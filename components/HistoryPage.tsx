import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { BusinessDetails, Receipt, Language, Currency } from '../types';
import Button from './Button';
import ReceiptPreview from './ReceiptPreview';
import { getExportOptions } from '../utils/dataPersistence';
import MonthlyChart from './MonthlyChart';
import { translations as allTranslationsObject } from '../i18n';


// Helper to parse the locale-specific date strings from receipts
const parseReceiptDate = (dateString: string, language: Language): Date | null => {
    const parts = dateString.split(/-|\//).map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    try {
        const [p1, p2, p3] = parts;
        // en: MM/DD/YYYY, he: DD/MM/YYYY
        const year = p3;
        const month = language === 'en' ? p1 - 1 : p2 - 1;
        const day = language === 'en' ? p2 : p1;
        const date = new Date(year, month, day);
        // Basic validation
        if (date.getFullYear() === year && date.getMonth() === month && date.getDate() === day) {
            return date;
        }
        return null;
    } catch {
        return null;
    }
};

interface HistoryPageProps {
  receipts: Receipt[];
  businessDetails: BusinessDetails;
  language: Language;
  allTranslations: typeof allTranslationsObject;
  exchangeRates: { ILS: number } | null;
  onImportReceipts: (receipts: Receipt[]) => void;
}

const HistoryPage: React.FC<HistoryPageProps> = ({ receipts, businessDetails, language, allTranslations, exchangeRates, onImportReceipts }) => {
  const t = allTranslations[language].history;

  const [receiptToDownload, setReceiptToDownload] = useState<{ receipt: Receipt; format: 'pdf' | 'png' } | null>(null);
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);

  const [view, setView] = useState<'table' | 'chart'>('table');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const [chartRange, setChartRange] = useState<'6m' | '12m'>('6m');
  const [displayCurrency, setDisplayCurrency] = useState<Currency>(language === 'he' ? 'ILS' : 'USD');
  
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDisplayCurrency(language === 'he' ? 'ILS' : 'USD');
  }, [language]);
  
  const aggregateTotal = useCallback((receiptsToSum: Receipt[]) => {
    if (!exchangeRates) return 0;

    const totalInUSD = receiptsToSum.reduce((sum, r) => {
        if (r.currency === 'USD') return sum + r.total;
        return sum + (r.total / exchangeRates.ILS); // Convert ILS to USD
    }, 0);

    if (displayCurrency === 'USD') return totalInUSD;
    return totalInUSD * exchangeRates.ILS; // Convert final USD total to ILS
  }, [exchangeRates, displayCurrency]);

  const sortedReceipts = useMemo(() => [...receipts].sort((a, b) => b.receiptNumber - a.receiptNumber), [receipts]);
  
  const availableMonths = useMemo(() => {
    const monthSet = new Set<string>();
    receipts.forEach(r => {
      const date = parseReceiptDate(r.date, r.language);
      if (date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        monthSet.add(`${year}-${month}`);
      }
    });
    return Array.from(monthSet).sort().reverse();
  }, [receipts]);

  const filteredReceipts = useMemo(() => {
    if (selectedMonth === 'all') {
      return sortedReceipts;
    }
    return sortedReceipts.filter(r => {
      const date = parseReceiptDate(r.date, r.language);
      if (date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        return `${year}-${month}` === selectedMonth;
      }
      return false;
    });
  }, [sortedReceipts, selectedMonth]);

  const chartData = useMemo(() => {
    if (!exchangeRates) return [];
    
    const numMonths = chartRange === '6m' ? 6 : 12;
    const now = new Date();
    const monthBuckets: { [key: string]: { receipts: Receipt[], label: string } } = {};

    for (let i = 0; i < numMonths; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const year = d.getFullYear();
        const month = d.getMonth();
        const key = `${year}-${String(month + 1).padStart(2, '0')}`;
        monthBuckets[key] = { receipts: [], label: `${t.months[month]}` };
    }

    receipts.forEach(r => {
        const date = parseReceiptDate(r.date, r.language);
        if (date) {
            const year = date.getFullYear();
            const month = date.getMonth();
            const key = `${year}-${String(month + 1).padStart(2, '0')}`;
            if (key in monthBuckets) {
                monthBuckets[key].receipts.push(r);
            }
        }
    });

    return Object.entries(monthBuckets)
        .map(([key, data]) => ({ 
            key, 
            label: data.label, 
            value: aggregateTotal(data.receipts) 
        }))
        .sort((a, b) => a.key.localeCompare(b.key));
  }, [receipts, chartRange, t.months, language, aggregateTotal, exchangeRates]);
  
  const formatOriginalCurrency = (value: number, currency: Currency) => {
    const locale = currency === 'ILS' ? 'he-IL' : 'en-US';
    return value.toLocaleString(locale, { style: 'currency', currency });
  };
  
  const formatAggregatedCurrency = (value: number) => {
    const locale = displayCurrency === 'ILS' ? 'he-IL' : 'en-US';
    return value.toLocaleString(locale, { style: 'currency', currency: displayCurrency });
  };
  
  const formatMonthForDisplay = (monthKey: string) => {
      const [year, month] = monthKey.split('-');
      return `${t.months[parseInt(month, 10) - 1]} ${year}`;
  }

  const monthlyTotal = useMemo(() => {
    const now = new Date();
    const currentMonthReceipts = receipts.filter(r => {
        const date = parseReceiptDate(r.date, r.language);
        return date && date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    });
    return aggregateTotal(currentMonthReceipts);
  }, [receipts, aggregateTotal, language]);

  const yearlyTotal = useMemo(() => {
    const now = new Date();
    const currentYearReceipts = receipts.filter(r => {
        const date = parseReceiptDate(r.date, r.language);
        return date && date.getFullYear() === now.getFullYear();
    });
    return aggregateTotal(currentYearReceipts);
  }, [receipts, aggregateTotal, language]);


  const download = (receipt: Receipt, format: 'pdf' | 'png') => {
    setOpenDropdownId(null); setIsDownloading(receipt.id); setReceiptToDownload({ receipt, format });
  };

  useEffect(() => {
    if (!receiptToDownload) return;
    const { receipt, format } = receiptToDownload;
    const element = document.getElementById(`hidden-preview-${receipt.id}`);
    if (!element) { setReceiptToDownload(null); setIsDownloading(null); return; }

    const exportOptions = getExportOptions(receipt.receiptNumber);

    const performExport = async () => {
      try {
        if (format === 'pdf') {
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
        } else if (format === 'png') {
          if (!(window as any).domtoimage) { throw new Error('dom-to-image library not loaded'); }
          const dataUrl = await (window as any).domtoimage.toPng(element, exportOptions.png);
          const link = document.createElement('a');
          link.download = `receipt-${receipt.receiptNumber}.png`;
          link.href = dataUrl;
          link.click();
        }
      } catch (err) { console.error("Export failed:", err); alert("Export failed! See console for details."); }
      finally { setReceiptToDownload(null); setIsDownloading(null); }
    };
    performExport();
  }, [receiptToDownload]);

  const handleDownloadAll = async () => {
    if (!filteredReceipts.length || isZipping) return;
    if (!(window as any).JSZip) { console.error("JSZip library is not loaded."); alert("Could not create ZIP file. Library not found."); return; }
    setIsZipping(true);
    try {
      const zip = new (window as any).JSZip();
      for (const receipt of filteredReceipts) {
        const element = document.getElementById(`hidden-preview-${receipt.id}`);
        if (!element) { console.warn(`Preview for #${receipt.receiptNumber} not found.`); continue; }
        const exportOptions = getExportOptions(receipt.receiptNumber);
        try {
          const pdfBlob = await (window as any).html2pdf().from(element.firstChild).set(exportOptions.pdf).output('blob');
          zip.file(`receipt-${String(receipt.receiptNumber).padStart(4, '0')}.pdf`, pdfBlob);
        } catch (err) { console.error(`Failed to gen PDF for #${receipt.receiptNumber}`, err); }
      }
      const zipContent = await zip.generateAsync({ type: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(zipContent);
      link.download = `receipts-${selectedMonth}-${new Date().toISOString().split('T')[0]}.zip`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (err) {
      console.error("Zipping failed:", err);
    } finally {
      setIsZipping(false);
    }
  };



  return (
    <div className="space-y-8">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h2 className="text-3xl font-bold">{t.title}</h2>
        <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
          <Button size="sm" variant={view === 'table' ? 'primary' : 'secondary'} onClick={() => setView('table')}>{t.tableView}</Button>
          <Button size="sm" variant={view === 'chart' ? 'primary' : 'secondary'} onClick={() => setView('chart')}>{t.chartView}</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-1 p-4 bg-white dark:bg-gray-800/50 rounded-lg shadow-sm">
            <h3 className="font-semibold mb-2">{t.displayCurrency}</h3>
            <div className="flex items-center gap-2">
                <Button className="flex-1" variant={displayCurrency === 'ILS' ? 'primary' : 'secondary'} onClick={() => setDisplayCurrency('ILS')}>₪ ILS</Button>
                <Button className="flex-1" variant={displayCurrency === 'USD' ? 'primary' : 'secondary'} onClick={() => setDisplayCurrency('USD')}>$ USD</Button>
            </div>
            {exchangeRates ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">{t.exchangeRate(exchangeRates.ILS.toFixed(2))}</p>
            ) : (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 animate-pulse">{t.loadingRates}</p>
            )}
        </div>
        <div className="p-4 bg-white dark:bg-gray-800/50 rounded-lg shadow-sm text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">{t.currentMonthTotal}</p>
          <p className="text-2xl font-bold font-mono">{exchangeRates ? formatAggregatedCurrency(monthlyTotal) : '...'}</p>
        </div>
        <div className="p-4 bg-white dark:bg-gray-800/50 rounded-lg shadow-sm text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">{t.currentYearTotal}</p>
          <p className="text-2xl font-bold font-mono">{exchangeRates ? formatAggregatedCurrency(yearlyTotal) : '...'}</p>
        </div>
      </div>

      {view === 'chart' ? (
        <div className="bg-white dark:bg-gray-800/50 rounded-lg shadow-sm p-4">
            <div className="flex justify-end gap-2 mb-4">
                <Button size="sm" variant={chartRange === '6m' ? 'primary' : 'secondary'} onClick={() => setChartRange('6m')}>{t.last6Months}</Button>
                <Button size="sm" variant={chartRange === '12m' ? 'primary' : 'secondary'} onClick={() => setChartRange('12m')}>{t.last12Months}</Button>
            </div>
            <MonthlyChart data={chartData} currency={displayCurrency} language={language} translations={t} />
        </div>
      ) : (
      <div className="bg-white dark:bg-gray-800/50 rounded-lg shadow-sm overflow-hidden">
        <div className="p-4 flex flex-wrap justify-between items-center gap-4 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-2">
                <label htmlFor="month-filter" className="text-sm font-medium">{t.filterByMonth}</label>
                <select id="month-filter" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="bg-gray-50 dark:bg-gray-900/50 border border-gray-300 dark:border-gray-600 rounded-md p-1.5 text-sm focus:ring-cyan-500 focus:border-cyan-500">
                    <option value="all">{t.allMonths}</option>
                    {availableMonths.map(month => <option key={month} value={month}>{formatMonthForDisplay(month)}</option>)}
                </select>
            </div>
            <div className="flex items-center gap-2">
                <Button onClick={handleDownloadAll} disabled={isZipping || filteredReceipts.length === 0}>
                    {isZipping ? t.zipping : t.downloadAllZip}
                </Button>
            </div>
        </div>
        
        {filteredReceipts.length === 0 ? (
          <p className="text-center p-8 text-gray-500 dark:text-gray-400">{t.noReceiptsFound}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900/50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">{t.receiptNo}</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">{t.date}</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">{t.client}</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">{t.total}</th>
                  <th scope="col" className="relative px-6 py-3"><span className="sr-only">{t.actions}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {filteredReceipts.map(receipt => (
                  <tr key={receipt.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">#{String(receipt.receiptNumber).padStart(4, '0')}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{receipt.date}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{receipt.clientName}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 font-mono">{formatOriginalCurrency(receipt.total, receipt.currency)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium relative">
                       <Button variant="secondary" onClick={() => setOpenDropdownId(openDropdownId === receipt.id ? null : receipt.id)} disabled={Boolean(isDownloading)}>
                        {isDownloading === receipt.id ? t.processing : t.download}
                      </Button>
                      {openDropdownId === receipt.id && (
                        <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-gray-800 rounded-md shadow-lg ring-1 ring-black ring-opacity-5 z-10">
                          <div className="py-1" role="menu" aria-orientation="vertical">
                            <a href="#" onClick={(e) => { e.preventDefault(); download(receipt, 'pdf'); }} className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700" role="menuitem">{t.downloadPdf}</a>
                            <a href="#" onClick={(e) => { e.preventDefault(); download(receipt, 'png'); }} className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700" role="menuitem">{t.downloadPng}</a>
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      <div style={{ position: 'absolute', left: '-9999px', top: 0, zIndex: -1 }}>
        {receipts.map(receipt => (
          <div key={`hidden-${receipt.id}`} id={`hidden-preview-${receipt.id}`} style={{ width: '210mm', height: '297mm' }}>
            <ReceiptPreview receipt={receipt} businessDetails={businessDetails} language={receipt.language} translations={allTranslations[receipt.language].receipt} />
          </div>
        ))}
      </div>
    </div>
  );
};

export default HistoryPage;