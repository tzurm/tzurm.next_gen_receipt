import React from 'react';
import type { BusinessDetails, Receipt, Language, Currency } from '../types';

interface ReceiptPreviewProps {
  receipt: Receipt;
  businessDetails: BusinessDetails;
  language: Language;
  translations: Record<string, string>;
}

const ReceiptPreview: React.FC<ReceiptPreviewProps> = ({ receipt, businessDetails, language, translations }) => {
  const isHebrew = language === 'he';
  const fontClass = isHebrew ? 'font-hebrew' : 'font-sans';
  const dirClass = isHebrew ? 'rtl' : 'ltr';

  const formatCurrency = (value: number, currency: Currency) => {
    const locale = currency === 'ILS' ? 'he-IL' : 'en-US';
    return value.toLocaleString(locale, {
      style: 'currency',
      currency: currency
    });
  };
  
  const isSignatureImage = businessDetails.signature?.startsWith('data:image');

  return (
    <div 
      className={`p-8 bg-white border border-gray-200 shadow-lg text-gray-800 w-full max-w-2xl mx-auto ${fontClass}`} 
      dir={dirClass}
    >
      <header className="flex justify-between items-start pb-6 border-b-2 border-gray-200">
        <div className="flex items-start gap-4">
          {businessDetails.logo && (
            <img src={businessDetails.logo} alt="Business Logo" className="h-16 w-16 object-contain flex-shrink-0" />
          )}
          <div>
            <h1 className="text-3xl font-bold text-gray-900">{businessDetails.name || translations.businessName}</h1>
            <p className="text-gray-600 whitespace-nowrap">{translations.taxIdLabel}: {businessDetails.taxId || 'N/A'}</p>
            {businessDetails.address && <p className="text-gray-600">{businessDetails.address}</p>}
          </div>
        </div>
        <div className={isHebrew ? 'text-left' : 'text-right'}>
          <h2 className="text-2xl font-semibold text-cyan-700">{translations.receiptTitle}</h2>
          <p className="text-gray-600">{translations.receiptNumber} #{String(receipt.receiptNumber).padStart(4, '0')}</p>
          <p className="text-gray-600">{translations.date}: {receipt.date}</p>
        </div>
      </header>

      <main className="my-8">
        <div className="mb-6">
          <p className="font-semibold text-gray-600">{translations.for}:</p>
          <p className="text-lg text-gray-800">{receipt.clientName}</p>
        </div>

        <table className="w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className={`p-3 font-semibold text-gray-700 ${isHebrew ? 'text-right' : 'text-left'}`}>{translations.description}</th>
              <th className={`p-3 font-semibold text-gray-700 w-32 ${isHebrew ? 'text-right' : 'text-left'}`}>{translations.total}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-gray-200">
              <td className={`p-3 align-top text-gray-800 whitespace-pre-wrap ${isHebrew ? 'text-right' : 'text-left'}`}>{receipt.description}</td>
              <td className={`p-3 align-top font-mono text-gray-800 ${isHebrew ? 'text-right' : 'text-left'}`}>{formatCurrency(receipt.total, receipt.currency)}</td>
            </tr>
          </tbody>
        </table>

        <div className={`flex mt-6 ${isHebrew ? 'justify-end' : 'justify-end'}`}>
          <div className="w-1/2">
            <div className="flex justify-between items-center bg-gray-100 p-4 rounded-md">
              <span className="text-xl font-bold text-gray-900">{translations.totalDue}</span>
              <span className="text-xl font-bold font-mono text-gray-900">{formatCurrency(receipt.total, receipt.currency)}</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="pt-6 text-center text-gray-500">
        <p>{translations.thankYou}</p>
        {isSignatureImage ? (
            <img src={businessDetails.signature} alt="Signature" className="mx-auto mt-4 h-16 object-contain" />
        ) : (
            <p className="mt-4 font-serif italic">{businessDetails.signature || translations.signature}</p>
        )}
      </footer>
    </div>
  );
};

export default ReceiptPreview;