import type { Receipt } from '../types';

// For Cookies
export const setCookie = (name: string, value: string, days: number): void => {
    let expires = "";
    if (days) {
        const date = new Date();
        date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
        expires = "; expires=" + date.toUTCString();
    }
    document.cookie = name + "=" + (value || "") + expires + "; path=/; SameSite=Lax";
};

export const getCookie = (name: string): string | null => {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return null;
};

// For LocalStorage
export const getStoredReceipts = (): Receipt[] => {
    const receiptsJSON = localStorage.getItem('receiptHistory');
    if (receiptsJSON) {
        try {
            return JSON.parse(receiptsJSON);
        } catch (e) {
            console.error("Failed to parse receipts from localStorage", e);
            return [];
        }
    }
    return [];
};

export const storeReceipts = (receipts: Receipt[]): void => {
    try {
        localStorage.setItem('receiptHistory', JSON.stringify(receipts));
    } catch (e) {
        console.error("Failed to store receipts in localStorage", e);
    }
};

// Exporter utilities
export const getExportOptions = (receiptNumber: number) => ({
  pdf: {
    margin: 0.5,
    filename: `receipt-${receiptNumber}.pdf`,
    image: { type: 'png', quality: 1.0 },
    html2canvas: { scale: 3, useCORS: true, letterRendering: true },
    jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
  },
  png: {
    quality: 1.0,
    width: 794,
    height: 1123,
    bgcolor: '#ffffff',
  }
});