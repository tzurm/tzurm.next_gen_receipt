import React, { useState, useEffect, useRef } from 'react';
import type { BusinessDetails, Receipt, Language } from './types';
import { getStoredReceipts, storeReceipts } from './utils/dataPersistence';
import ReceiptGenerator from './components/ReceiptGenerator';
import HistoryPage from './components/HistoryPage';
import Logo from './components/Logo';
import Sidebar from './components/Sidebar';
import { translations } from './i18n';

type Page = 'generator' | 'history';

const App: React.FC = () => {
  const [page, setPage] = useState<Page>('generator');
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem('language') as Language || 'he'));
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('theme') as 'light' | 'dark' || 'light'));

  const [businessDetails, setBusinessDetails] = useState<BusinessDetails>({
    name: '', taxId: '', address: '', signature: null, logo: null
  });
  const [lastReceiptNumber, setLastReceiptNumber] = useState<number>(0);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [exchangeRates, setExchangeRates] = useState<{ ILS: number } | null>(null);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  const t = translations[language];
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Theme
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);
  
  useEffect(() => {
    // Language
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'he' ? 'rtl' : 'ltr';
    document.body.classList.remove('font-sans', 'font-hebrew');
    document.body.classList.add(language === 'he' ? 'font-hebrew' : 'font-sans');
    localStorage.setItem('language', language);
  }, [language]);

  const toggleTheme = () => setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  const toggleLanguage = () => setLanguage(prev => (prev === 'he' ? 'en' : 'he'));
  
  // Fetch exchange rates on initial load
  useEffect(() => {
    const fetchRates = async () => {
      try {
        const response = await fetch('https://api.frankfurter.app/latest?from=USD&to=ILS');
        if (!response.ok) {
          throw new Error('Failed to fetch exchange rates');
        }
        const data = await response.json();
        setExchangeRates(data.rates);
      } catch (error) {
        console.error("Could not fetch exchange rates:", error);
        // Fallback rate in case of API failure
        setExchangeRates({ ILS: 3.7 }); 
      }
    };
    fetchRates();
  }, []);

  useEffect(() => {
    const savedDetails = localStorage.getItem('businessDetails');
    if (savedDetails) {
      try { setBusinessDetails(JSON.parse(savedDetails)); } catch (e) { console.error(e); }
    }
    const savedNumber = localStorage.getItem('lastReceiptNumber');
    if (savedNumber) {
      const parsedNumber = parseInt(savedNumber, 10);
      if (!isNaN(parsedNumber)) setLastReceiptNumber(parsedNumber);
    }
    const storedReceipts = getStoredReceipts();
    setReceipts(storedReceipts);
    if(storedReceipts.length > 0 && !savedNumber) {
        const maxNumber = Math.max(...storedReceipts.map(r => r.receiptNumber), 0);
        setLastReceiptNumber(maxNumber);
        localStorage.setItem('lastReceiptNumber', String(maxNumber));
    }

    setIsLoaded(true);
  }, []);

  const handleBusinessDetailsChange = (newDetails: BusinessDetails) => {
    setBusinessDetails(newDetails);
    localStorage.setItem('businessDetails', JSON.stringify(newDetails));
  };

  const handleAddReceipt = (newReceiptData: Omit<Receipt, 'id' | 'date'>): Receipt => {
    const dateOptions: Intl.DateTimeFormatOptions = language === 'he' 
        ? { day: '2-digit', month: '2-digit', year: 'numeric' }
        : { year: 'numeric', month: '2-digit', day: '2-digit' };
    const locale = language === 'he' ? 'he-IL' : 'en-US';

    const newReceipt: Receipt = {
      ...newReceiptData,
      id: new Date().toISOString() + Math.random(),
      date: new Date().toLocaleDateString(locale, dateOptions).replace(/\./g, '-'),
    };

    const updatedReceipts = [...receipts, newReceipt];
    setReceipts(updatedReceipts);
    storeReceipts(updatedReceipts);

    const newLastReceiptNumber = Math.max(lastReceiptNumber, newReceipt.receiptNumber);
    setLastReceiptNumber(newLastReceiptNumber);
    localStorage.setItem('lastReceiptNumber', String(newLastReceiptNumber));
    
    return newReceipt;
  };

  const handleImportReceipts = (importedReceipts: Receipt[]) => {
      // Merge strategy: add new receipts, ignore ones with existing IDs
      const existingIds = new Set(receipts.map(r => r.id));
      const newReceipts = importedReceipts.filter(r => r.id && !existingIds.has(r.id));
      
      if (newReceipts.length === 0) {
          alert(t.history.importNoNew);
          return;
      }

      const updatedReceipts = [...receipts, ...newReceipts];
      setReceipts(updatedReceipts);
      storeReceipts(updatedReceipts);

      const maxNumber = Math.max(...updatedReceipts.map(r => r.receiptNumber), 0);
      setLastReceiptNumber(maxNumber);
      localStorage.setItem('lastReceiptNumber', String(maxNumber));

      alert(t.history.importSuccess(newReceipts.length));
  };

  const handleClearHistory = () => {
    if (window.confirm('Are you sure you want to clear all receipt history? This action cannot be undone.')) {
      setReceipts([]);
      storeReceipts([]);
    }
  };

  const handleExportJSON = () => {
    const jsonContent = JSON.stringify(receipts, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `receipt-history-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleImportClick = () => {
    importInputRef.current?.click();
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const text = e.target?.result as string;
            const data = JSON.parse(text);
            
            if (!Array.isArray(data)) {
                throw new Error("Imported file is not a valid JSON array.");
            }

            const importedReceipts: Receipt[] = data.map((item: any) => {
                if (
                    typeof item.id !== 'string' ||
                    typeof item.receiptNumber !== 'number' ||
                    typeof item.date !== 'string' ||
                    typeof item.clientName !== 'string' ||
                    typeof item.description !== 'string' ||
                    typeof item.total !== 'number' ||
                    !['ILS', 'USD'].includes(item.currency) ||
                    !['he', 'en'].includes(item.language)
                ) {
                    throw new Error(`Invalid receipt object found in JSON file: ${JSON.stringify(item)}`);
                }
                return item as Receipt;
            });
            handleImportReceipts(importedReceipts);
        } catch (error) {
            console.error("Failed to parse JSON:", error);
            alert(t.history.importError);
        } finally {
            if (importInputRef.current) {
                importInputRef.current.value = "";
            }
        }
    };
    reader.readAsText(file);
  };


  const NavLink: React.FC<{ targetPage: Page, children: React.ReactNode }> = ({ targetPage, children }) => {
    const isActive = page === targetPage;
    return (
      <button 
        onClick={() => setPage(targetPage)}
        className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
          isActive ? 'bg-gray-200 dark:bg-gray-700 text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
        }`}
      >
        {children}
      </button>
    );
  };

  if (!isLoaded) {
    return (
        <div className="flex items-center justify-center h-screen">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-cyan-600"></div>
        </div>
    );
  }

  return (
    <div className="grid grid-cols-[auto,1fr] h-screen bg-gray-50 dark:bg-gray-900 text-slate-800 dark:text-slate-200">
      <input type="file" accept=".json,application/json" ref={importInputRef} onChange={handleFileImport} className="hidden" />
      <Sidebar 
        language={language}
        toggleLanguage={toggleLanguage}
        theme={theme}
        toggleTheme={toggleTheme}
        businessDetails={businessDetails}
        onBusinessDetailsChange={handleBusinessDetailsChange}
        onClearHistory={handleClearHistory}
        onExport={handleExportJSON}
        onImport={handleImportClick}
        className="col-start-1 col-end-2"
      />
      <div className="col-start-2 col-end-3 flex-1 flex flex-col overflow-hidden">
        <header className="bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm sticky top-0 z-10 border-b border-gray-200 dark:border-gray-800">
          <nav className="container mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center py-3">
            <div className="flex items-center gap-3">
              <Logo />
              <h1 className="text-xl font-semibold text-gray-800 dark:text-white">{t.appTitle}</h1>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-lg">
                  <NavLink targetPage="generator">{t.nav.generator}</NavLink>
                  <NavLink targetPage="history">{t.nav.history}</NavLink>
              </div>
            </div>
          </nav>
        </header>
        <main className="flex-1 overflow-y-auto container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
          {page === 'generator' ? (
            <ReceiptGenerator 
              businessDetails={businessDetails}
              lastReceiptNumber={lastReceiptNumber}
              onBusinessDetailsChange={handleBusinessDetailsChange}
              onAddReceipt={handleAddReceipt}
              language={language}
              translations={t}
            />
          ) : (
            <HistoryPage receipts={receipts} businessDetails={businessDetails} language={language} allTranslations={translations} exchangeRates={exchangeRates} onImportReceipts={handleImportReceipts} />
          )}
        </main>
      </div>
    </div>
  );
};

export default App;