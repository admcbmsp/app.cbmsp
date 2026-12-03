import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import { ControlHeight, getControlHeightClass } from '../../library/utils/controlHeight';
import type {
  DashboardCardDefinition,
  DashboardViewSnapshotDto,
} from './dashboard.types';
import type { DashboardPreferencesDto, SavedDashboardViewDto } from '../../services/api/dto';
import { cloneDashboardSnapshot } from './dashboard.utils';
import { maximumSavedDashboardViews } from './dashboard.constants';

interface DashboardViewTemplatesProps {
  preferences?: DashboardPreferencesDto;
  snapshot: DashboardViewSnapshotDto;
  cards: readonly DashboardCardDefinition[];
  onApply: (snapshot: DashboardViewSnapshotDto) => void;
  onApplyDefault: () => void;
  onSave: (preferences: DashboardPreferencesDto) => Promise<void>;
}

const createId = () => `dashboard-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function DashboardViewTemplates({
  preferences,
  snapshot,
  cards,
  onApply,
  onApplyDefault,
  onSave,
}: DashboardViewTemplatesProps) {
  const views = preferences?.views ?? [];
  const defaultViewId = preferences?.defaultViewId ?? null;
  const [isOpen, setIsOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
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

  const persist = (nextViews: SavedDashboardViewDto[], nextDefaultViewId: string | null) => {
    setSaving(true);
    setSaveError('');
    void onSave({ views: nextViews, defaultViewId: nextDefaultViewId })
      .catch(() => setSaveError('Não foi possível salvar as visualizações do dashboard.'))
      .finally(() => setSaving(false));
  };

  const saveNewView = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newName.trim().slice(0, 60);
    if (!name || views.length >= maximumSavedDashboardViews) return;
    const now = new Date().toISOString();
    const view: SavedDashboardViewDto = {
      id: createId(),
      name,
      snapshot: cloneDashboardSnapshot(snapshot),
      createdAt: now,
      updatedAt: now,
    };
    persist([view, ...views], defaultViewId ?? view.id);
    setNewName('');
  };

  const applyView = (view: SavedDashboardViewDto) => {
    onApply(cloneDashboardSnapshot(view.snapshot));
    setIsOpen(false);
  };

  const updateView = (view: SavedDashboardViewDto) => {
    const updated = {
      ...view,
      snapshot: cloneDashboardSnapshot(snapshot),
      updatedAt: new Date().toISOString(),
    };
    persist(views.map((entry) => entry.id === view.id ? updated : entry), defaultViewId);
  };

  const renameView = (view: SavedDashboardViewDto) => {
    const result = window.prompt('Nome da visualização', view.name);
    const name = result?.trim().slice(0, 60);
    if (!name) return;
    persist(views.map((entry) => entry.id === view.id
      ? { ...entry, name, updatedAt: new Date().toISOString() }
      : entry), defaultViewId);
  };

  const removeView = (view: SavedDashboardViewDto) => {
    const remaining = views.filter((entry) => entry.id !== view.id);
    const nextDefaultId = defaultViewId === view.id ? remaining[0]?.id ?? null : defaultViewId;
    persist(remaining, nextDefaultId);
    setDeleteId(null);
  };

  const toggleCard = (cardId: DashboardCardDefinition['id'], checked: boolean) => {
    const nextCards = checked
      ? [...snapshot.cards, cardId]
      : snapshot.cards.filter((selected) => selected !== cardId);
    onApply({ ...cloneDashboardSnapshot(snapshot), cards: nextCards });
  };

  const moveCard = (cardId: DashboardCardDefinition['id'], delta: number) => {
    const index = snapshot.cards.indexOf(cardId);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= snapshot.cards.length) return;
    const nextCards = [...snapshot.cards];
    [nextCards[index], nextCards[target]] = [nextCards[target], nextCards[index]];
    onApply({ ...cloneDashboardSnapshot(snapshot), cards: nextCards });
  };

  const dateLabel = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(date);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Visualizações do dashboard"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((current) => !current)}
        className={`inline-flex ${getControlHeightClass(ControlHeight.Medium)} items-center gap-2 rounded border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      >
        <Icon name="dashboard" className="h-4 w-4" />
        Visualizações
        {views.length > 0 && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">{views.length}</span>}
      </button>

      {isOpen && (
        <section role="dialog" aria-label="Visualizações do dashboard" className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex max-h-[min(80vh,44rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded border border-slate-200 bg-white shadow-xl">
          <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Visualizações do dashboard</h2>
              <p className="mt-0.5 text-xs text-slate-500">EB, cards e ordem salvos na sua conta</p>
            </div>
            <button type="button" aria-label="Fechar visualizações" onClick={() => setIsOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <Icon name="close" className="h-4 w-4" />
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
            <button
              type="button"
              onClick={() => {
                onApplyDefault();
                setIsOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Icon name="check" className="h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-800">Default</span>
                <span className="block text-xs text-slate-500">EB do perfil, cards e ordem iniciais</span>
              </span>
            </button>

            <fieldset className="rounded border border-slate-200 p-3">
              <legend className="px-1 text-xs font-semibold text-slate-700">Cards desta visualização</legend>
              <div className="space-y-1">
                {cards.map((card) => {
                  const selectedIndex = snapshot.cards.indexOf(card.id);
                  const selected = selectedIndex >= 0;
                  return (
                    <div key={card.id} className="flex min-h-10 items-center gap-2 rounded px-1 hover:bg-slate-50">
                      <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={(event) => toggleCard(card.id, event.target.checked)}
                          className="h-4 w-4 shrink-0 accent-[var(--color-primary)]"
                        />
                        <span className="min-w-0 break-words">{card.label}</span>
                      </label>
                      <span className="flex shrink-0 flex-col items-center">
                        <button type="button" aria-label={`Mover ${card.label} para cima`} disabled={!selected || selectedIndex === 0} onClick={() => moveCard(card.id, -1)} className="flex h-4 w-5 items-center justify-center rounded-sm text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                          <Icon name="chevron-up" className="h-3 w-3" />
                        </button>
                        <button type="button" aria-label={`Mover ${card.label} para baixo`} disabled={!selected || selectedIndex === snapshot.cards.length - 1} onClick={() => moveCard(card.id, 1)} className="flex h-4 w-5 items-center justify-center rounded-sm text-slate-500 hover:bg-slate-100 disabled:opacity-30">
                          <Icon name="chevron-down" className="h-3 w-3" />
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            <form onSubmit={saveNewView} className="rounded-md bg-slate-50 p-3">
              <label htmlFor="dashboard-view-name" className="mb-1.5 block text-xs font-semibold text-slate-700">Salvar filtros e cards atuais</label>
              <div className="flex gap-2">
                <input
                  id="dashboard-view-name"
                  value={newName}
                  maxLength={60}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Nome da visualização"
                  disabled={saving || views.length >= maximumSavedDashboardViews}
                          className={`${getControlHeightClass(ControlHeight.Medium)} min-w-0 flex-1 rounded border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-[var(--color-focus)]`}
                />
                <Button type="submit" disabled={saving || !newName.trim() || views.length >= maximumSavedDashboardViews} className="px-3 text-xs">Salvar</Button>
              </div>
              {views.length >= maximumSavedDashboardViews && <p className="mt-2 text-xs text-slate-500">Limite de {maximumSavedDashboardViews} visualizações atingido.</p>}
            </form>

            {saveError && <p role="alert" className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700">{saveError}</p>}
            {views.length === 0 ? (
              <p className="px-2 py-4 text-center text-sm text-slate-500">Nenhuma visualização salva ainda.</p>
            ) : (
              <ul className="space-y-2">
                {views.map((view) => (
              <li key={view.id} className="rounded border border-slate-200 p-3">
                    <button type="button" onClick={() => applyView(view)} className="block w-full rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                      <span className="block truncate text-sm font-semibold text-slate-800">{view.name}</span>
                      <span className="mt-1 block text-[11px] text-slate-400">
                        Atualizada em {dateLabel(view.updatedAt)} · {view.snapshot.cards.length} cards
                      </span>
                      {defaultViewId === view.id && <span className="mt-1 inline-flex rounded bg-[var(--color-hover)] px-2 py-0.5 text-[10px] font-semibold text-primary">Abre automaticamente</span>}
                    </button>
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
                      <button type="button" disabled={saving} onClick={() => applyView(view)} className="rounded bg-[var(--color-hover)] px-2 py-1 text-xs font-semibold text-primary hover:opacity-80 disabled:opacity-50">Aplicar</button>
                      {defaultViewId !== view.id && <button type="button" disabled={saving} onClick={() => persist(views, view.id)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-50">Usar como padrão</button>}
                      <button type="button" disabled={saving} onClick={() => updateView(view)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-50">Salvar alterações</button>
                      <button type="button" disabled={saving} onClick={() => renameView(view)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-50">Renomear</button>
                      <button type="button" disabled={saving} onClick={() => setDeleteId(view.id)} className="rounded px-2 py-1 text-xs text-rose-700 hover:bg-rose-50 disabled:opacity-50">Excluir</button>
                    </div>
                    {deleteId === view.id && (
                      <div className="mt-2 rounded border border-rose-200 bg-rose-50 p-2.5">
                        <p className="text-xs text-rose-800">Excluir “{view.name}”?</p>
                        <div className="mt-2 flex justify-end gap-2">
                          <button type="button" onClick={() => setDeleteId(null)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-white">Cancelar</button>
                          <button type="button" disabled={saving} onClick={() => removeView(view)} className="rounded border border-rose-300 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-white disabled:opacity-50">Confirmar exclusão</button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
