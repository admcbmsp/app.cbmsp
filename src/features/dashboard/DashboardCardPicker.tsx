import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { ControlHeight, getControlHeightClass } from '../../library/utils/controlHeight';
import type { DashboardCardDefinition } from './dashboard.types';
import type { DashboardCardId } from '../../services/api/dto';

interface DashboardCardPickerProps {
  cards: readonly DashboardCardDefinition[];
  selectedCards: readonly DashboardCardId[];
  onChange: (selectedCards: DashboardCardId[]) => void;
}

export function DashboardCardPicker({ cards, selectedCards, onChange }: DashboardCardPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setIsOpen(false);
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

  const toggleCard = (cardId: DashboardCardId, checked: boolean) => {
    onChange(checked
      ? [...selectedCards, cardId]
      : selectedCards.filter((selected) => selected !== cardId));
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Selecionar cards do dashboard"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((current) => !current)}
        className={`inline-flex ${getControlHeightClass(ControlHeight.Medium)} items-center gap-2 rounded border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      >
        <Icon name="dashboard" className="h-4 w-4" />
        Cards
        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
          {selectedCards.length}/{cards.length}
        </span>
      </button>

      {isOpen && (
        <section
          role="dialog"
          aria-label="Selecionar cards do dashboard"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded border border-slate-200 bg-white shadow-xl"
        >
          <div className="border-b border-slate-100 px-3 py-2.5">
            <h2 className="text-sm font-semibold text-slate-900">Cards exibidos</h2>
            <p className="mt-0.5 text-xs text-slate-500">Selecione quais cards aparecem no dashboard.</p>
          </div>
          <fieldset className="max-h-72 overflow-y-auto p-2">
            <legend className="sr-only">Cards exibidos</legend>
            {cards.map((card) => (
              <label key={card.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm text-slate-700 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={selectedCards.includes(card.id)}
                  onChange={(event) => toggleCard(card.id, event.target.checked)}
                  className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                />
                <span className="min-w-0 break-words">{card.label}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex justify-end border-t border-slate-100 px-3 py-2">
            <button type="button" onClick={() => setIsOpen(false)} className="rounded px-2 py-1 text-sm font-medium text-slate-700 hover:bg-slate-100">
              Concluir
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
