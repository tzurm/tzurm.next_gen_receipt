export type Language = 'he' | 'en';
export type Currency = 'ILS' | 'USD';

export interface BusinessDetails {
  name: string;
  taxId: string;
  address: string;
  signature: string | null; // Can be text or base64 image data
  logo: string | null; // Can be base64 image data
}

export interface Receipt {
  id: string;
  receiptNumber: number;
  date: string;
  clientName: string;
  description: string;
  total: number;
  currency: Currency;
  language: Language; // Store the language used for this receipt
}