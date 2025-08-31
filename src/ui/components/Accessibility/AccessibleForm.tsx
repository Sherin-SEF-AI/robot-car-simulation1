import React, { useRef, useEffect } from 'react';
import { useAccessibilityContext } from './AccessibilityProvider';
import './AccessibleForm.css';

interface FormFieldProps {
  id: string;
  label: string;
  type?: 'text' | 'number' | 'email' | 'password' | 'tel' | 'url';
  value: string | number;
  onChange: (value: string | number) => void;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helpText?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
}

export const FormField: React.FC<FormFieldProps> = ({
  id,
  label,
  type = 'text',
  value,
  onChange,
  required = false,
  disabled = false,
  error,
  helpText,
  placeholder,
  min,
  max,
  step,
}) => {
  const { announce, playAudioCue } = useAccessibilityContext();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
    onChange(newValue);
  };

  const handleBlur = () => {
    if (error) {
      playAudioCue('error');
      announce(`Error in ${label}: ${error}`, 'assertive');
    }
  };

  const describedByIds = [
    helpText && `${id}-help`,
    error && `${id}-error`,
  ].filter(Boolean).join(' ');

  return (
    <div className={`form-field ${error ? 'form-field--error' : ''}`}>
      <label htmlFor={id} className="form-field__label">
        {label}
        {required && <span className="form-field__required" aria-label="required">*</span>}
      </label>
      
      <input
        ref={inputRef}
        id={id}
        type={type}
        value={value}
        onChange={handleChange}
        onBlur={handleBlur}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        className="form-field__input"
        aria-describedby={describedByIds || undefined}
        aria-invalid={error ? 'true' : 'false'}
      />
      
      {helpText && (
        <div id={`${id}-help`} className="form-field__help">
          {helpText}
        </div>
      )}
      
      {error && (
        <div id={`${id}-error`} className="form-field__error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
};

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helpText?: string;
}

export const SelectField: React.FC<SelectFieldProps> = ({
  id,
  label,
  value,
  onChange,
  options,
  required = false,
  disabled = false,
  error,
  helpText,
}) => {
  const { announce, playAudioCue } = useAccessibilityContext();

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value);
    const selectedOption = options.find(opt => opt.value === e.target.value);
    if (selectedOption) {
      announce(`Selected ${selectedOption.label}`);
      playAudioCue('success');
    }
  };

  const describedByIds = [
    helpText && `${id}-help`,
    error && `${id}-error`,
  ].filter(Boolean).join(' ');

  return (
    <div className={`form-field ${error ? 'form-field--error' : ''}`}>
      <label htmlFor={id} className="form-field__label">
        {label}
        {required && <span className="form-field__required" aria-label="required">*</span>}
      </label>
      
      <select
        id={id}
        value={value}
        onChange={handleChange}
        disabled={disabled}
        required={required}
        className="form-field__select"
        aria-describedby={describedByIds || undefined}
        aria-invalid={error ? 'true' : 'false'}
      >
        <option value="">Select an option</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      
      {helpText && (
        <div id={`${id}-help`} className="form-field__help">
          {helpText}
        </div>
      )}
      
      {error && (
        <div id={`${id}-error`} className="form-field__error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
};

interface CheckboxFieldProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  error?: string;
  helpText?: string;
}

export const CheckboxField: React.FC<CheckboxFieldProps> = ({
  id,
  label,
  checked,
  onChange,
  disabled = false,
  error,
  helpText,
}) => {
  const { announce, playAudioCue } = useAccessibilityContext();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newChecked = e.target.checked;
    onChange(newChecked);
    announce(`${label} ${newChecked ? 'checked' : 'unchecked'}`);
    playAudioCue(newChecked ? 'success' : 'info');
  };

  const describedByIds = [
    helpText && `${id}-help`,
    error && `${id}-error`,
  ].filter(Boolean).join(' ');

  return (
    <div className={`form-field form-field--checkbox ${error ? 'form-field--error' : ''}`}>
      <label htmlFor={id} className="form-field__checkbox-label">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={handleChange}
          disabled={disabled}
          className="form-field__checkbox"
          aria-describedby={describedByIds || undefined}
          aria-invalid={error ? 'true' : 'false'}
        />
        <span className="form-field__checkbox-text">{label}</span>
      </label>
      
      {helpText && (
        <div id={`${id}-help`} className="form-field__help">
          {helpText}
        </div>
      )}
      
      {error && (
        <div id={`${id}-error`} className="form-field__error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
};