import React from 'react';
import { ChevronDown, Plus, Minus } from 'lucide-react';
import styles from './Fields.module.css';

// ── TextField ──
export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  className?: string;
}

export function TextField({
  label,
  helperText,
  error,
  className = '',
  id,
  ...rest
}: TextFieldProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`${styles.fieldWrapper} ${className}`}>
      {label && (
        <div className={styles.labelRow}>
          <label htmlFor={inputId} className={styles.label}>
            {label}
          </label>
          {error ? (
            <span className={styles.errorText}>{error}</span>
          ) : helperText ? (
            <span className={styles.helperText}>{helperText}</span>
          ) : null}
        </div>
      )}
      <input
        id={inputId}
        className={`${styles.input} ${error ? styles.inputError : ''}`}
        {...rest}
      />
    </div>
  );
}

// ── AmountField (₹ prefix & tabular numerals) ──
export interface AmountFieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label?: string;
  value: string | number;
  onChange: (value: string) => void;
  helperText?: string;
  error?: string;
  className?: string;
}

export function AmountField({
  label,
  value,
  onChange,
  helperText,
  error,
  className = '',
  id,
  placeholder = '0.00',
  ...rest
}: AmountFieldProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`${styles.fieldWrapper} ${className}`}>
      {label && (
        <div className={styles.labelRow}>
          <label htmlFor={inputId} className={styles.label}>
            {label}
          </label>
          {error ? (
            <span className={styles.errorText}>{error}</span>
          ) : helperText ? (
            <span className={styles.helperText}>{helperText}</span>
          ) : null}
        </div>
      )}
      <div className={styles.amountContainer}>
        <span className={styles.currencyPrefix}>₹</span>
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${styles.input} ${styles.amountInput} ${error ? styles.inputError : ''}`}
          {...rest}
        />
      </div>
    </div>
  );
}

// ── Select (with "create new" option) ──
export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: SelectOption[];
  onCreateNew?: () => void;
  createNewText?: string;
  helperText?: string;
  error?: string;
  className?: string;
}

export function Select({
  label,
  options,
  onCreateNew,
  createNewText = '+ Create new...',
  helperText,
  error,
  className = '',
  onChange,
  id,
  ...rest
}: SelectProps) {
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (e.target.value === '__CREATE_NEW__') {
      if (onCreateNew) {
        onCreateNew();
      }
      return;
    }
    onChange?.(e);
  };

  return (
    <div className={`${styles.fieldWrapper} ${className}`}>
      {label && (
        <div className={styles.labelRow}>
          <label htmlFor={selectId} className={styles.label}>
            {label}
          </label>
          {error ? (
            <span className={styles.errorText}>{error}</span>
          ) : helperText ? (
            <span className={styles.helperText}>{helperText}</span>
          ) : null}
        </div>
      )}
      <div className={styles.selectWrapper}>
        <select
          id={selectId}
          className={`${styles.input} ${styles.select} ${error ? styles.inputError : ''}`}
          onChange={handleChange}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
          {onCreateNew && (
            <option value="__CREATE_NEW__" style={{ fontWeight: 600 }}>
              {createNewText}
            </option>
          )}
        </select>
        <ChevronDown size={16} className={styles.selectChevron} />
      </div>
    </div>
  );
}

// ── DateField ──
export interface DateFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  className?: string;
}

export function DateField({
  label,
  helperText,
  error,
  className = '',
  id,
  ...rest
}: DateFieldProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`${styles.fieldWrapper} ${className}`}>
      {label && (
        <div className={styles.labelRow}>
          <label htmlFor={inputId} className={styles.label}>
            {label}
          </label>
          {error ? (
            <span className={styles.errorText}>{error}</span>
          ) : helperText ? (
            <span className={styles.helperText}>{helperText}</span>
          ) : null}
        </div>
      )}
      <input
        id={inputId}
        type="date"
        className={`${styles.input} ${error ? styles.inputError : ''}`}
        {...rest}
      />
    </div>
  );
}

// ── TimeField ──
export interface TimeFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  className?: string;
}

export function TimeField({
  label,
  helperText,
  error,
  className = '',
  id,
  ...rest
}: TimeFieldProps) {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className={`${styles.fieldWrapper} ${className}`}>
      {label && (
        <div className={styles.labelRow}>
          <label htmlFor={inputId} className={styles.label}>
            {label}
          </label>
          {error ? (
            <span className={styles.errorText}>{error}</span>
          ) : helperText ? (
            <span className={styles.helperText}>{helperText}</span>
          ) : null}
        </div>
      )}
      <input
        id={inputId}
        type="time"
        className={`${styles.input} ${error ? styles.inputError : ''}`}
        {...rest}
      />
    </div>
  );
}

// ── Switch ──
export interface SwitchProps {
  label?: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled = false,
  className = '',
}: SwitchProps) {
  return (
    <div
      className={`${styles.switchRow} ${className}`}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (!disabled && (e.key === ' ' || e.key === 'Enter')) {
          e.preventDefault();
          onChange(!checked);
        }
      }}
    >
      {(label || description) && (
        <div className={styles.switchInfo}>
          {label && <span className={styles.label}>{label}</span>}
          {description && <span className={styles.helperText}>{description}</span>}
        </div>
      )}

      <div
        className={`${styles.switchTrack} ${checked ? styles.switchTrackActive : ''}`}
        style={{ opacity: disabled ? 0.5 : 1 }}
      >
        <div className={`${styles.switchThumb} ${checked ? styles.switchThumbActive : ''}`} />
      </div>
    </div>
  );
}

// ── Stepper ──
export interface StepperProps {
  label?: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  helperText?: string;
  className?: string;
}

export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = '',
  helperText,
  className = '',
}: StepperProps) {
  const canDec = value > min;
  const canInc = value < max;

  const handleDec = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canDec) onChange(Math.max(min, value - step));
  };

  const handleInc = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canInc) onChange(Math.min(max, value + step));
  };

  return (
    <div className={`${styles.fieldWrapper} ${className}`}>
      {label && (
        <div className={styles.labelRow}>
          <span className={styles.label}>{label}</span>
          {helperText && <span className={styles.helperText}>{helperText}</span>}
        </div>
      )}
      <div className={styles.stepperRow}>
        <button
          type="button"
          className={styles.stepperBtn}
          onClick={handleDec}
          disabled={!canDec}
          aria-label="Decrease"
        >
          <Minus size={15} strokeWidth={2} />
        </button>
        <span className={styles.stepperValue}>
          {value}
          {unit ? ` ${unit}` : ''}
        </span>
        <button
          type="button"
          className={styles.stepperBtn}
          onClick={handleInc}
          disabled={!canInc}
          aria-label="Increase"
        >
          <Plus size={15} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
