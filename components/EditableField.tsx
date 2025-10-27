import React, { useState, useRef, useEffect, useCallback } from 'react';

interface EditableFieldProps {
  initialValue: string;
  onSave: (value: string) => void;
  isTextarea?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  as?: 'h1' | 'p' | 'span';
}

const EditableField: React.FC<EditableFieldProps> = ({ 
    initialValue, 
    onSave, 
    isTextarea = false, 
    placeholder, 
    className,
    inputClassName,
    as: Component = 'span' 
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(initialValue);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const handleSave = useCallback(() => {
    setIsEditing(false);
    if (value.trim() !== initialValue.trim()) {
      onSave(value);
    }
  }, [value, initialValue, onSave]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !isTextarea) {
      inputRef.current?.blur();
    }
    if (e.key === 'Escape') {
      setValue(initialValue);
      setIsEditing(false);
    }
  };
  
  const commonInputClasses = "bg-cyan-50 dark:bg-gray-900/50 p-1 -m-1 rounded-md outline-none ring-2 ring-cyan-500 w-full";

  if (isEditing) {
    if (isTextarea) {
      return (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={`${commonInputClasses} ${inputClassName} resize-none`}
          rows={4}
        />
      );
    }
    return (
      <input
        ref={inputRef as React.RefObject<HTMLInputElement>}
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`${commonInputClasses} ${inputClassName}`}
      />
    );
  }

  return (
    <Component onClick={() => setIsEditing(true)} className={`cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 p-1 -m-1 rounded-md transition-colors min-h-[1em] block w-full ${className}`}>
      {value.trim() || <span className="text-gray-400">{placeholder}</span>}
    </Component>
  );
};

export default EditableField;