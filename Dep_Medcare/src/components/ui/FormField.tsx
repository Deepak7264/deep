import type { InputHTMLAttributes } from 'react';

// Small controlled field helpers. They keep forms short and make every label a real <label>.

type InputType = 'text' | 'email' | 'date' | 'number' | 'password' | 'tel' | 'datetime-local';

interface TextFieldProps extends Pick<
  InputHTMLAttributes<HTMLInputElement>,
  'name' | 'maxLength' | 'step' | 'min' | 'max' | 'autoComplete' | 'placeholder' | 'inputMode'
> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: InputType;
  required?: boolean;
  hint?: string;
  className?: string;
}

export function TextField({ label, value, onChange, type = 'text', required, hint, className, ...rest }: TextFieldProps) {
  return (
    <label className={className ? `field ${className}` : 'field'}>
      <span className="field__label">
        {label}
        {required ? ' *' : ''}
      </span>
      <input
        className="input"
        type={type}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        {...rest}
      />
      {hint && <span className="muted">{hint}</span>}
    </label>
  );
}

interface TextAreaFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  hint?: string;
  className?: string;
}

export function TextAreaField({ label, value, onChange, maxLength, hint, className }: TextAreaFieldProps) {
  return (
    <label className={className ? `field ${className}` : 'field'}>
      <span className="field__label">{label}</span>
      <textarea
        className="textarea"
        rows={3}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <span className="muted">{hint}</span>}
    </label>
  );
}

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<SelectOption>;
  /** When set, adds an empty first option with this text. */
  placeholder?: string;
  name?: string;
  className?: string;
}

export function SelectField({ label, value, onChange, options, placeholder, name, className }: SelectFieldProps) {
  return (
    <label className={className ? `field ${className}` : 'field'}>
      <span className="field__label">{label}</span>
      <select className="input" name={name} value={value} onChange={(event) => onChange(event.target.value)}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
