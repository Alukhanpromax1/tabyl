import { forwardRef, useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const inputCls =
  'w-full min-h-14 rounded-[16px] border-2 border-line bg-surface px-4 text-[17px] text-text placeholder:text-muted/80 ' +
  'transition-colors duration-200 focus:border-primary focus:outline-none focus-visible:outline-none aria-[invalid=true]:border-alarm';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; help?: string; error?: string | null };

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, help, error, type, className = '', id: idProp, ...rest }, ref) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const isPw = type === 'password';
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold text-primary-ink">
        {label}
      </label>
      <div className="relative">
        <input
          ref={ref}
          id={id}
          type={isPw && show ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : help ? `${id}-help` : undefined}
          className={`${inputCls} ${isPw ? 'pr-14' : ''}`}
          {...rest}
        />
        {isPw && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? t('auth.hidePassword') : t('auth.showPassword')}
            aria-pressed={show}
            className="absolute right-1 top-1 inline-flex size-12 items-center justify-center rounded-xl text-muted hover:text-primary"
          >
            {show ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-err`} role="alert" className="mt-1.5 text-[15px] font-medium text-alarm">
          {error}
        </p>
      ) : help ? (
        <p id={`${id}-help`} className="mt-1.5 text-[15px] text-muted">
          {help}
        </p>
      ) : null}
    </div>
  );
});

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; help?: string };
export function TextArea({ label, help, className = '', ...rest }: AreaProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold text-primary-ink">
        {label}
      </label>
      <textarea
        id={id}
        aria-describedby={help ? `${id}-help` : undefined}
        className={`${inputCls} min-h-24 py-3 leading-snug`}
        {...rest}
      />
      {help && (
        <p id={`${id}-help`} className="mt-1.5 text-[15px] text-muted">
          {help}
        </p>
      )}
    </div>
  );
}

export { inputCls };
