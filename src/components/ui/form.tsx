'use client';

import clsx from 'clsx';
import type { Currency } from '@/lib/money';

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="text-label font-semibold text-text-muted">{label}</div>
      {children}
    </section>
  );
}

export function TextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  invalid = false,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  invalid?: boolean;
  className?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={clsx(
        'h-13 w-full rounded-button border bg-card px-3.5 text-body text-text outline-none',
        invalid ? 'border-danger' : value ? 'border-accent' : 'border-hairline',
        className,
      )}
    />
  );
}

const CURRENCIES: { value: Currency; label: string }[] = [
  { value: 'AUD', label: 'A$' },
  { value: 'KRW', label: '원' },
];

export function CurrencyToggle({
  value,
  onChange,
}: {
  value: Currency;
  onChange: (v: Currency) => void;
}) {
  return (
    <div className="flex flex-none gap-1">
      {CURRENCIES.map((c) => (
        <button
          key={c.value}
          type="button"
          onClick={() => onChange(c.value)}
          aria-pressed={value === c.value}
          className={clsx(
            'h-13 w-13 rounded-button text-body font-semibold transition-colors',
            value === c.value
              ? 'bg-accent text-white'
              : 'border border-hairline bg-card text-text-muted',
          )}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
