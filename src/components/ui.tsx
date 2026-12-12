import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { useT } from '../i18n';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400',
  secondary:
    'bg-white text-stone-900 ring-1 ring-stone-300 hover:bg-stone-100 dark:bg-stone-900 dark:text-stone-100 dark:ring-stone-700 dark:hover:bg-stone-800',
  ghost: 'text-stone-700 hover:bg-stone-200/60 dark:text-stone-300 dark:hover:bg-stone-800',
  danger: 'bg-red-700 text-white hover:bg-red-800 dark:bg-red-500 dark:text-stone-950',
};

/** Buttons are at least 44 px tall: the brief's minimum tap target. */
export function Button({
  variant = 'primary',
  icon,
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; icon?: IconName }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={20} />}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex size-11 items-center justify-center rounded-full text-stone-700 hover:bg-stone-200/70 dark:text-stone-300 dark:hover:bg-stone-800 ${className}`}
      {...rest}
    >
      <Icon name={icon} />
    </button>
  );
}

export function Chip({
  selected,
  onClick,
  children,
  className = '',
  tone = 'brand',
}: {
  selected?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
  tone?: 'brand' | 'danger';
}) {
  const on =
    tone === 'danger'
      ? 'bg-red-700 text-white ring-red-700 dark:bg-red-500 dark:text-stone-950'
      : 'bg-emerald-700 text-white ring-emerald-700 dark:bg-emerald-500 dark:text-stone-950 dark:ring-emerald-500';
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-medium ring-1 transition-colors ${
        selected ? on : 'bg-white text-stone-800 ring-stone-300 hover:bg-stone-100 dark:bg-stone-900 dark:text-stone-200 dark:ring-stone-700'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function PageHeader({ title, subtitle, back, action }: { title: string; subtitle?: string; back?: () => void; action?: ReactNode }) {
  const { t } = useT();
  return (
    <header className="sticky top-0 z-20 flex min-h-14 items-center gap-1 bg-stone-50/90 px-3 backdrop-blur dark:bg-stone-950/90">
      {back && <IconButton icon="back" label={t('common.back')} onClick={back} />}
      <div className="flex-1 px-1 py-2">
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-stone-600 dark:text-stone-400">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Section({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`px-4 py-3 ${className}`}>
      {title && <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-600 dark:text-stone-400">{title}</h2>}
      {children}
    </section>
  );
}

/** Bottom sheet dialog. Escape or the backdrop closes it; focus moves inside. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { t } = useT();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-stone-50 shadow-xl outline-none sm:rounded-3xl dark:bg-stone-900"
      >
        <div className="sticky top-0 z-10 flex items-center gap-2 bg-stone-50 px-4 pt-3 pb-2 dark:bg-stone-900">
          <h2 className="flex-1 text-lg font-bold">{title}</h2>
          <IconButton icon="close" label={t('common.close')} onClick={onClose} />
        </div>
        <div className="pb-safe px-4">{children}</div>
      </div>
    </div>
  );
}

export function ScoreRing({ score, size = 48 }: { score: number; size?: number }) {
  const pct = Math.round(score * 100);
  const r = 18;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Score ${pct} / 100`}>
      <svg viewBox="0 0 44 44" width={size} height={size} className="-rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="stroke-stone-200 dark:stroke-stone-700" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score)}
          className="stroke-emerald-600 dark:stroke-emerald-400"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold" aria-hidden>
        {pct}
      </span>
    </div>
  );
}

export function Toggle3({ value, options, onChange, label }: { value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-stone-200/70 p-1 dark:bg-stone-800">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`min-h-10 rounded-lg px-3 text-sm font-medium ${value === o.value ? 'bg-white shadow-sm dark:bg-stone-950' : 'text-stone-700 dark:text-stone-300'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="mx-4 my-8 rounded-3xl border border-dashed border-stone-300 p-6 text-center dark:border-stone-700">
      <p className="text-lg font-semibold">{title}</p>
      {body && <p className="mt-1 text-stone-600 dark:text-stone-400">{body}</p>}
      {action && <div className="mt-4 flex flex-col items-center gap-2">{action}</div>}
    </div>
  );
}
