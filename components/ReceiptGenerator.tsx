import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { BusinessDetails, Receipt, Language, Currency } from '../types';
import { getExportOptions } from '../utils/dataPersistence';
import Button from './Button';
import ReceiptPreview from './ReceiptPreview';
import SignaturePad from './SignaturePad';
import EditableField from './EditableField';

// Helper to convert file to Base64
const toBase64 = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
});

interface ReceiptGeneratorProps {
  businessDetails: BusinessDetails;
  lastReceiptNumber: number;
  onBusinessDetailsChange: (details: BusinessDetails) => void;
  // FIX: Corrected Omit syntax. Properties to omit should be a union type.
  onAddReceipt: (receiptData: Omit<Receipt, 'id' | 'date'>) => Receipt;
  language: Language;
  translations: Record<string, any>;
}

const ReceiptGenerator: React.FC<ReceiptGeneratorProps> = ({ 
  businessDetails, 
  lastReceiptNumber,
  onBusinessDetailsChange,
  onAddReceipt,
  language,
  translations,
}) => {
  const t = translations.generator;
  const receiptT = translations.receipt;

  // Form state reflects the editable receipt
  const [currentBusinessDetails, setCurrentBusinessDetails] = useState<BusinessDetails>(businessDetails);
  const [currentReceiptNumber, setCurrentReceiptNumber] = useState(lastReceiptNumber + 1);
  const [clientName, setClientName] = useState('');
  const [description, setDescription] = useState('');
  const [total, setTotal] = useState<number | ''>('');
  const [currency, setCurrency] = useState<Currency>(language === 'he' ? 'ILS' : 'USD');
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  // Export state
  const [isProcessing, setIsProcessing] = useState(false);
  const [receiptToExport, setReceiptToExport] = useState<Receipt | null>(null);
  const [exportFormat, setExportFormat] = useState<'pdf' | 'png' | null>(null);


  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  
  // FIX: Corrected Omit syntax. Properties to omit should be a union type.
  const currentReceiptData: Omit<Receipt, 'id' | 'date'> = {
    receiptNumber: currentReceiptNumber,
    clientName,
    description,
    total: total || 0,
    currency,
    language,
  };
  
  const handleNewReceipt = useCallback(() => {
    setCurrentReceiptNumber(lastReceiptNumber + 1);
    setClientName('');
    setDescription('');
    setTotal('');
    setIsSaved(false);
  }, [lastReceiptNumber]);

  useEffect(() => {
    setCurrency(language === 'he' ? 'ILS' : 'USD');
  }, [language]);
  
  useEffect(() => {
      setCurrentBusinessDetails(businessDetails);
  }, [businessDetails]);
  
  const handleDetailChange = (field: keyof BusinessDetails, value: string | null) => {
      const newDetails = { ...currentBusinessDetails, [field]: value };
      setCurrentBusinessDetails(newDetails);
      onBusinessDetailsChange(newDetails);
  };
  
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const base64 = await toBase64(file);
      handleDetailChange('logo', base64);
    }
  };

  const clearLogo = () => {
    handleDetailChange('logo', null);
    if (logoInputRef.current) {
        logoInputRef.current.value = "";
    }
  };

  const handleSignatureImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const base64 = await toBase64(file);
      handleDetailChange('signature', base64);
    }
  };
  
  const handleSignatureSave = (dataUrl: string) => {
    handleDetailChange('signature', dataUrl);
    setShowSignaturePad(false);
  };

  const clearSignatureImage = () => {
    handleDetailChange('signature', null);
    if(fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  };

  const triggerExport = (format: 'pdf' | 'png') => {
    if (!clientName || !description || !total) {
      alert(t.fillAllFields);
      return;
    }

    setIsProcessing(true);
    let receiptWithDateAndId;
    if (!isSaved) {
      receiptWithDateAndId = onAddReceipt(currentReceiptData);
      setIsSaved(true);
    } else {
        receiptWithDateAndId = {
            ...currentReceiptData,
            id: 'export-only',
            date: new Date().toLocaleDateString(language === 'he' ? 'he-IL' : 'en-US', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\./g, '-'),
        }
    }
    setExportFormat(format);
    setReceiptToExport(receiptWithDateAndId);
  };

  useEffect(() => {
    if (!receiptToExport || !exportFormat) return;

    const element = document.getElementById('receipt-export-container');
    if (!element) {
      setIsProcessing(false);
      return;
    }

    const exportOptions = getExportOptions(receiptToExport.receiptNumber);

    const performExport = async () => {
      try {
        if (exportFormat === 'pdf') {
          if (!(window as any).html2pdf) { throw new Error('html2pdf library not loaded'); }
          const clonedElement = element.cloneNode(true) as HTMLElement;
          const walker = document.createTreeWalker(clonedElement, NodeFilter.SHOW_TEXT, null, false);
          let node;
          while (node = walker.nextNode()) {
            if (node.nodeValue) {
              node.nodeValue = node.nodeValue.replace(/ /g, '\u00A0');
            }
          }
          await (window as any).html2pdf().from(clonedElement).set(exportOptions.pdf).save();
        } else if (exportFormat === 'png') {
          if (!(window as any).domtoimage) { throw new Error('dom-to-image library not loaded'); }
          const dataUrl = await (window as any).domtoimage.toPng(element, exportOptions.png);
          const link = document.createElement('a');
          link.download = `receipt-${receiptToExport.receiptNumber}.png`;
          link.href = dataUrl;
          link.click();
        }
      } catch (err) {
        console.error("Export failed:", err);
        alert("Export failed! See console for details.");
      } finally {
        setReceiptToExport(null);
        setExportFormat(null);
        setIsProcessing(false);
      }
    };
    
    performExport();
  }, [receiptToExport, exportFormat]);

  const isSignatureImage = currentBusinessDetails.signature?.startsWith('data:image');
  const dirClass = language === 'he' ? 'rtl' : 'ltr';
  const fontClass = language === 'he' ? 'font-hebrew' : 'font-sans';
  const isHebrew = language === 'he';

  const formatCurrency = useCallback((value: number, curr: Currency) => {
    const locale = curr === 'ILS' ? 'he-IL' : 'en-US';
    try {
        return value.toLocaleString(locale, { style: 'currency', currency: curr });
    } catch {
        return `${curr} ${value}`;
    }
  }, []);

  return (
    <div className="flex flex-col items-center">
      {showSignaturePad && (
        <SignaturePad 
          onSave={handleSignatureSave} 
          onClose={() => setShowSignaturePad(false)} 
          translations={{
            signatureModalTitle: t.signatureModalTitle,
            clear: t.clear,
            save: t.save,
            cancel: t.cancel,
          }}
        />
      )}
      
      {/* The main editable receipt component */}
      <div 
        id="editable-receipt" 
        className={`p-8 bg-white dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 rounded-xl shadow-lg text-gray-800 dark:text-gray-200 w-full max-w-4xl mx-auto ${fontClass}`} 
        dir={dirClass}
        style={{ wordSpacing: isHebrew ? '0.15em' : 'normal' }}
      >
        <header className="flex justify-between items-start pb-6 border-b-2 border-gray-200 dark:border-gray-700">
          <div className="flex items-start gap-4">
            {/* Logo Uploader */}
            <div className="relative group flex-shrink-0">
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-800/50 rounded-md flex items-center justify-center border-2 border-dashed border-gray-300 dark:border-gray-600">
                    {currentBusinessDetails.logo ? (
                        <img src={currentBusinessDetails.logo} alt="Business Logo" className="w-full h-full object-contain rounded-md p-1" />
                    ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" /></svg>
                    )}
                </div>
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-md pointer-events-none">
                    <div className="flex items-center gap-2 pointer-events-auto">
                        <input type="file" accept="image/*" ref={logoInputRef} onChange={handleLogoUpload} className="hidden" id="logo-upload"/>
                        <Button variant="secondary" size="sm" onClick={() => logoInputRef.current?.click()}>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                        </Button>
                        {currentBusinessDetails.logo && (
                            <Button variant="secondary" size="sm" onClick={clearLogo}>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                            </Button>
                        )}
                    </div>
                </div>
            </div>
            {/* Business Details */}
            <div>
              <EditableField as="h1" initialValue={currentBusinessDetails.name} onSave={(v) => handleDetailChange('name', v)} placeholder={t.businessNamePlaceholder} className="text-3xl font-bold text-gray-900 dark:text-white" />
              <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                <span className="whitespace-nowrap">{receiptT.taxIdLabel}:</span>
                <EditableField initialValue={currentBusinessDetails.taxId} onSave={(v) => handleDetailChange('taxId', v)} placeholder={t.taxIdPlaceholder} />
              </div>
              <EditableField initialValue={currentBusinessDetails.address} onSave={(v) => handleDetailChange('address', v)} placeholder={t.addressPlaceholder} className="text-gray-600 dark:text-gray-400" />
            </div>
          </div>
          <div className={`${isHebrew ? 'text-left' : 'text-right'} flex-shrink-0`}>
            <h2 className="text-2xl font-semibold text-cyan-700">{receiptT.receiptTitle}</h2>
            <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400 justify-end">
              <span>#</span>
              <input 
                type="number"
                value={String(currentReceiptNumber).padStart(4, '0')}
                onChange={(e) => setCurrentReceiptNumber(parseInt(e.target.value, 10) || 0)}
                className="w-20 bg-transparent focus:bg-cyan-50 dark:focus:bg-gray-900/50 p-1 -m-1 rounded-md outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <p className="text-gray-600 dark:text-gray-400">{new Date().toLocaleDateString(language === 'he' ? 'he-IL' : 'en-US')}</p>
          </div>
        </header>

        <main className="my-8">
          <div className="mb-6">
            <p className="font-semibold text-gray-600 dark:text-gray-400">{receiptT.for}</p>
            <EditableField initialValue={clientName} onSave={setClientName} placeholder={t.clientNamePlaceholder} className="text-lg text-gray-800 dark:text-gray-200" />
          </div>

          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className={`p-3 font-semibold text-gray-700 dark:text-gray-300 ${isHebrew ? 'text-right' : 'text-left'}`}>{receiptT.description}</th>
                <th className={`p-3 font-semibold text-gray-700 dark:text-gray-300 w-48 ${isHebrew ? 'text-right' : 'text-left'}`}>{receiptT.total}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-gray-200 dark:border-gray-700">
                <td className="p-3 align-top">
                    <EditableField isTextarea initialValue={description} onSave={setDescription} placeholder={t.descriptionPlaceholder} className="text-gray-800 dark:text-gray-200" />
                </td>
                <td className="p-3 align-top">
                    <div className="flex items-center gap-1">
                        <input
                            type="number"
                            value={total}
                            onChange={(e) => setTotal(parseFloat(e.target.value) || '')}
                            placeholder="0.00"
                            className="w-full font-mono text-gray-800 dark:text-gray-200 bg-transparent focus:bg-cyan-50 dark:focus:bg-gray-900/50 p-1 -m-1 rounded-md outline-none focus:ring-2 focus:ring-cyan-500"
                        />
                         <select 
                            value={currency}
                            onChange={(e) => setCurrency(e.target.value as Currency)}
                            className="bg-transparent focus:bg-cyan-50 dark:focus:bg-gray-900/50 p-1 -m-1 border-none rounded-md outline-none focus:ring-2 focus:ring-cyan-500 text-gray-800 dark:text-gray-200"
                        >
                            <option value="ILS">₪</option>
                            <option value="USD">$</option>
                        </select>
                    </div>
                </td>
              </tr>
            </tbody>
          </table>

          <div className={`flex mt-6 ${isHebrew ? 'justify-start' : 'justify-end'}`}>
            <div className="w-1/2 min-w-[250px]">
              <div className="flex justify-between items-center bg-gray-100 dark:bg-gray-900/50 p-4 rounded-md">
                <span className="text-xl font-bold text-gray-900 dark:text-white">{receiptT.totalDue}</span>
                <span className="text-xl font-bold font-mono text-gray-900 dark:text-white">{formatCurrency(total || 0, currency)}</span>
              </div>
            </div>
          </div>
        </main>

        <footer className="pt-6 text-center text-gray-500 dark:text-gray-400">
          <p>{receiptT.thankYou}</p>
          <div className="relative group w-64 mx-auto mt-4 p-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800/50 rounded-md" >
            {isSignatureImage ? (
                <img src={currentBusinessDetails.signature} alt="Signature" className="mx-auto h-16 object-contain" />
            ) : (
                <EditableField 
                    initialValue={currentBusinessDetails.signature || ''} 
                    onSave={(v) => handleDetailChange('signature', v)}
                    placeholder={t.signaturePlaceholder}
                    className="font-serif italic text-center"
                />
            )}
             <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-md">
                 <div className="flex items-center gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setShowSignaturePad(true)}>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.5L16.732 3.732z" /></svg>
                    </Button>
                    <input type="file" accept="image/*" ref={fileInputRef} onChange={handleSignatureImageUpload} className="hidden" id="signature-upload"/>
                    <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                    </Button>
                    {currentBusinessDetails.signature && (
                        <Button variant="secondary" size="sm" onClick={clearSignatureImage}>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                        </Button>
                    )}
                 </div>
             </div>
          </div>
        </footer>
      </div>

      <div className="flex flex-wrap justify-center gap-2 my-8">
        <Button onClick={() => triggerExport('pdf')} disabled={isProcessing} variant="secondary">{isProcessing ? t.processing : t.downloadPdf}</Button>
        <Button onClick={() => triggerExport('png')} disabled={isProcessing} variant="secondary">{isProcessing ? t.processing : t.downloadPng}</Button>
        <Button onClick={handleNewReceipt} disabled={isProcessing}>{t.newReceipt}</Button>
      </div>

      {receiptToExport && (
        <div style={{ position: 'absolute', left: '-9999px', top: 0, zIndex: -1, width: '210mm', height: '297mm' }}>
          <div id="receipt-export-container">
            <ReceiptPreview receipt={receiptToExport} businessDetails={businessDetails} language={receiptToExport.language} translations={receiptT} />
          </div>
        </div>
      )}
    </div>
  );
};

export default ReceiptGenerator;