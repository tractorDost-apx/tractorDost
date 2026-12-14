'use client';

import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';

export interface NumberStepperProps {
  name: string;
  /** Field label, used for accessible button names. */
  label: string;
  value: number | string | null | undefined;
  onValueChange: (value: number | null) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Whole numbers only: blocks the decimal point while typing. */
  integer?: boolean;
  placeholder?: string;
  /** Red border state. The caller renders the message. */
  invalid?: boolean;
  disabled?: boolean;
}

const NEGATIVE_MESSAGE = 'Negative values are not allowed.';

const toNumber = (value: NumberStepperProps['value']): number | null => {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
};

/**
 * Number input with − / + buttons. Values are clamped to [min, max], and negative numbers are
 * never passed to onValueChange: typing or pasting one is rejected with a short notice.
 */
export default function NumberStepper({
  name,
  label,
  value,
  onValueChange,
  min,
  max,
  step = 1,
  integer = false,
  placeholder = 'Not specified',
  invalid = false,
  disabled = false,
}: NumberStepperProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const current = toNumber(value);
  const decimals = Number.isInteger(step) ? 0 : 2;

  const clamp = (n: number) => {
    let next = Number(n.toFixed(decimals));
    if (min !== undefined && next < min) next = min;
    if (max !== undefined && next > max) next = max;
    return next;
  };

  const stepBy = (direction: 1 | -1) => {
    setNotice(null);
    // An empty field starts from the lowest allowed value.
    const next = current === null ? (min ?? 0) : current + direction * step;
    onValueChange(clamp(next));
  };

  const atMin = min !== undefined && current !== null && current <= min;
  const atMax = max !== undefined && current !== null && current >= max;

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.trim();
    if (raw === '') {
      setNotice(null);
      onValueChange(null);
      return;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    if (n < 0) {
      setNotice(NEGATIVE_MESSAGE);
      return; // not propagated: the controlled input snaps back to the last valid value
    }
    setNotice(null);
    onValueChange(n);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const blocked = ['-', '+', 'e', 'E'];
    if (integer) blocked.push('.', ',');
    if (!blocked.includes(e.key)) return;
    e.preventDefault();
    if (e.key === '-') setNotice(NEGATIVE_MESSAGE);
  };

  const borderClass = invalid
    ? 'border-red-500/50 focus-within:border-red-500 focus-within:ring-red-500/20'
    : 'border-transparent focus-within:border-[var(--color-brand-green)]/50 focus-within:ring-[var(--color-brand-green)]/20';

  const buttonClass =
    'text-foreground/70 hover:bg-foreground/10 hover:text-foreground flex w-11 shrink-0 items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-30';

  return (
    <div className="flex w-full flex-col gap-1">
      <div
        className={`bg-foreground/5 focus-within:bg-background flex w-full items-stretch overflow-hidden rounded-xl border transition-all focus-within:ring-2 ${borderClass} ${disabled ? 'opacity-60' : ''}`}
      >
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => stepBy(-1)}
          disabled={disabled || atMin}
          className={buttonClass}
        >
          <Minus size={16} />
        </button>
        <input
          id={name}
          name={name}
          type="number"
          inputMode={integer ? 'numeric' : 'decimal'}
          min={min}
          max={max}
          step={step}
          value={current ?? ''}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          onWheel={(e) => e.currentTarget.blur()}
          onBlur={() => setNotice(null)}
          placeholder={placeholder}
          disabled={disabled}
          aria-invalid={invalid}
          className="text-foreground placeholder:text-foreground/30 min-w-0 flex-1 [appearance:textfield] bg-transparent px-2 py-3 text-center text-sm font-bold outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => stepBy(1)}
          disabled={disabled || atMax}
          className={buttonClass}
        >
          <Plus size={16} />
        </button>
      </div>
      {notice && (
        <p className="animate-fade-in text-[11px] font-semibold text-amber-500">{notice}</p>
      )}
    </div>
  );
}
