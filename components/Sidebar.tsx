import React from 'react';
import type { Language, BusinessDetails } from '../types';
import ToggleSwitch from './ToggleSwitch';
import Button from './Button';

interface SidebarProps {
  language: Language;
  toggleLanguage: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  businessDetails: BusinessDetails;
  onBusinessDetailsChange: (details: BusinessDetails) => void;
  onClearHistory: () => void;
  onExport: () => void;
  onImport: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ 
  language,
  toggleLanguage,
  theme,
  toggleTheme,
  businessDetails,
  onBusinessDetailsChange,
  onClearHistory,
  onExport,
  onImport,
}) => {

  const handleDetailChange = (field: keyof BusinessDetails, value: string) => {
    onBusinessDetailsChange({ ...businessDetails, [field]: value });
  };

  return (
    <div className="w-64 bg-gray-100 dark:bg-gray-800 p-4 space-y-6">
      <div>
        <h3 className="font-semibold mb-2">Settings</h3>
        <div className="flex justify-between items-center">
          <ToggleSwitch 
            checked={theme === 'dark'}
            onChange={toggleTheme}
            leftLabel="Light"
            rightLabel="Dark"
          />
        </div>
        <div className="flex justify-between items-center mt-2">
          <ToggleSwitch 
            checked={language === 'he'}
            onChange={toggleLanguage}
            leftLabel="English"
            rightLabel="עברית"
          />
        </div>
      </div>

      <div>
        <h3 className="font-semibold mb-2">Business Details</h3>
        <div className="space-y-2">
          <div>
            <label htmlFor="businessName" className="text-sm">Business Name</label>
            <input 
              id="businessName" 
              type="text" 
              value={businessDetails.name}
              onChange={(e) => handleDetailChange('name', e.target.value)}
              className="w-full p-1 border rounded-md bg-white dark:bg-gray-700"
            />
          </div>
          <div>
            <label htmlFor="taxId" className="text-sm">Tax ID</label>
            <input 
              id="taxId" 
              type="text" 
              value={businessDetails.taxId}
              onChange={(e) => handleDetailChange('taxId', e.target.value)}
              className="w-full p-1 border rounded-md bg-white dark:bg-gray-700"
            />
          </div>
          <div>
            <label htmlFor="address" className="text-sm">Address</label>
            <input 
              id="address" 
              type="text" 
              value={businessDetails.address || ''}
              onChange={(e) => handleDetailChange('address', e.target.value)}
              className="w-full p-1 border rounded-md bg-white dark:bg-gray-700"
            />
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-semibold mb-2">Data Management</h3>
        <div className="space-y-2">
          <Button onClick={onExport} variant="secondary" className="w-full">Export Backup</Button>
          <Button onClick={onImport} variant="secondary" className="w-full">Import Backup</Button>
          <Button onClick={onClearHistory} variant="danger" className="w-full">Clear History</Button>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;