import { useState } from 'react';

export interface PasswordInputProps {
  id: string;
  label: string;
  name: string;
  placeholder?: string;
  autoComplete: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  title?: string;
  hint?: string;
}

export function PasswordInput({ id, label, hint, ...inputProps }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const fieldName = label.toLowerCase();

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-control">
        <input id={id} type={visible ? 'text' : 'password'} {...inputProps} />
        <button
          type="button"
          className="password-toggle"
          aria-label={visible ? `Hide ${fieldName}` : `Show ${fieldName}`}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}
