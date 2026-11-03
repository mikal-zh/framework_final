import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';

const CONTROL_CLASSES =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 focus:outline-none aria-[invalid=true]:border-red-500';

interface FieldWrapperProps {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function FieldWrapper({ label, htmlFor, error, hint, children }: FieldWrapperProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
  error?: string;
  hint?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, name, error, hint, id, ...inputProps },
  ref,
) {
  const inputId = id ?? name;
  return (
    <FieldWrapper label={label} htmlFor={inputId} error={error} hint={hint}>
      <input
        ref={ref}
        id={inputId}
        name={name}
        aria-invalid={error !== undefined}
        className={CONTROL_CLASSES}
        {...inputProps}
      />
    </FieldWrapper>
  );
});

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  name: string;
  error?: string;
}

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(
  function TextAreaField({ label, name, error, id, ...textAreaProps }, ref) {
    const textAreaId = id ?? name;
    return (
      <FieldWrapper label={label} htmlFor={textAreaId} error={error}>
        <textarea
          ref={ref}
          id={textAreaId}
          name={name}
          aria-invalid={error !== undefined}
          className={CONTROL_CLASSES}
          {...textAreaProps}
        />
      </FieldWrapper>
    );
  },
);

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  name: string;
  error?: string;
  children: ReactNode;
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(function SelectField(
  { label, name, error, id, children, ...selectProps },
  ref,
) {
  const selectId = id ?? name;
  return (
    <FieldWrapper label={label} htmlFor={selectId} error={error}>
      <select
        ref={ref}
        id={selectId}
        name={name}
        aria-invalid={error !== undefined}
        className={CONTROL_CLASSES}
        {...selectProps}
      >
        {children}
      </select>
    </FieldWrapper>
  );
});
