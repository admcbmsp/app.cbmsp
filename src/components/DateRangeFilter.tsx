import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { COLOR_TRANSITION_CLASS } from '../theme/motion';
import { ControlHeight, getControlHeightClass } from '../library/utils/controlHeight';

type DateRangeFilterProps = {
  id: string;
  label: string;
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
};

export function DateRangeFilter({ id, label, from, to, onChange }: DateRangeFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = `${id}-range`;
  const headingId = `${id}-heading`;
  const hasRange = Boolean(from && to);
  const isDraftValid = Boolean(draftFrom && draftTo && draftFrom <= draftTo);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const toggleOpen = () => {
    if (!isOpen) {
      setDraftFrom(from);
      setDraftTo(to);
    }
    setIsOpen((current) => !current);
  };

  const clearRange = () => {
    setDraftFrom('');
    setDraftTo('');
    onChange('', '');
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const applyRange = () => {
    if (!isDraftValid) return;
    onChange(draftFrom, draftTo);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        aria-haspopup="dialog"
        onClick={toggleOpen}
        className={`inline-flex ${getControlHeightClass(ControlHeight.Medium)} max-w-64 items-center gap-2 rounded-md border px-3 text-sm font-medium ${COLOR_TRANSITION_CLASS} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${hasRange ? 'border-primary bg-[var(--color-hover)] text-primary' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}
      >
        <span className="truncate">{label}</span>
        <Icon name="chevron-down" className={`h-3.5 w-3.5 shrink-0 text-slate-400 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          id={panelId}
          role="dialog"
          aria-labelledby={headingId}
          className="absolute left-0 top-[calc(100%+0.5rem)] z-40 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-md border border-slate-200 bg-white shadow-xl shadow-slate-900/10 sm:left-auto sm:right-0"
        >
          <p id={headingId} className="px-3 pb-1.5 pt-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            Período da última movimentação
          </p>
          <div className="flex flex-col gap-3 p-3 sm:grid sm:grid-cols-2">
            <label htmlFor={`${id}-from`} className="min-w-0">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">De</span>
              <input
                id={`${id}-from`}
                type="date"
                value={draftFrom}
                max={draftTo || undefined}
                onChange={(event) => setDraftFrom(event.target.value)}
                className={`${getControlHeightClass(ControlHeight.Medium)} w-full min-w-0 rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-[var(--color-focus)]`}
              />
            </label>
            <label htmlFor={`${id}-to`} className="min-w-0">
              <span className="mb-1.5 block text-xs font-semibold text-slate-600">Até</span>
              <input
                id={`${id}-to`}
                type="date"
                value={draftTo}
                min={draftFrom || undefined}
                onChange={(event) => setDraftTo(event.target.value)}
                className={`${getControlHeightClass(ControlHeight.Medium)} w-full min-w-0 rounded-md border border-slate-200 bg-white px-2.5 text-sm text-slate-700 outline-none focus:border-primary focus:ring-2 focus:ring-[var(--color-focus)]`}
              />
            </label>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
            <button type="button" onClick={clearRange} className={`rounded-md px-2 py-1 text-sm text-slate-500 ${COLOR_TRANSITION_CLASS} hover:bg-slate-100 hover:text-slate-800`}>
              Limpar
            </button>
            <button
              type="button"
              onClick={applyRange}
              disabled={!isDraftValid}
              className={`rounded-md px-2 py-1 text-sm font-medium ${COLOR_TRANSITION_CLASS} ${isDraftValid ? 'text-slate-800 hover:bg-slate-100' : 'cursor-not-allowed text-slate-300'}`}
            >
              Aplicar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
