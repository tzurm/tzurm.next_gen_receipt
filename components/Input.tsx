import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

const Input: React.FC<InputProps> = ({ label, ...props }) => (
  <div className="w-full">
    <label className="block text-sm font-medium text-gray-600 dark:text-gray-400 mb-1.5">{label}</label>
    <input
      {...props}
      className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800/50 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 transition text-gray-900 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500"
    />
  </div>
);

export default Input;