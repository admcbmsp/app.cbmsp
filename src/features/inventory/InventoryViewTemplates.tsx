import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import type { InventoryTypeStatus, ItemState, OperationalStatus } from '../../types/domain';
import { Button } from '../../library';
import { ControlHeight, getControlHeightClass } from '../../library/utils/controlHeight';
import { columns, defaultColumns, defaultGroupColumns, inventoryTypeStatuses, operationalStatuses, states, statuses } from './inventory.constants';
import type { ColumnKey, InventoryGroupColumnKey } from './inventory.types';

export interface InventoryLayoutFilters {
  q: string;
  eb: string;
  types: string[];
  statuses: InventoryTypeStatus[];
  states: ItemState[];
  operationalStatuses: OperationalStatus[];
}

export interface InventoryLayoutSnapshot {
  filters: InventoryLayoutFilters;
  detailColumns: ColumnKey[];
  groupColumns: InventoryGroupColumnKey[];
}

interface SavedInventoryLayout {
  id: string;
  name: string;
  snapshot: InventoryLayoutSnapshot;
  createdAt: string;
  updatedAt: string;
}

interface InventoryViewTemplatesProps {
  userId: string;
  snapshot: InventoryLayoutSnapshot;
  onApply: (snapshot: InventoryLayoutSnapshot) => void;
  onApplyDefault?: () => void;
  autoApplyDefault?: boolean;
}

const currentKey = (userId: string) => `cbmsp:inventory-views:v3:${encodeURIComponent(userId)}`;
const legacyKey = (userId: string) => `cbmsp:inventory-views:v2:${encodeURIComponent(userId)}`;
const detailColumnOptions = new Set<string>(columns.map(({ key }) => key));
const groupColumnOptions = new Set<string>([
  'description',
  'total',
  'registrationStatus',
  ...operationalStatuses.map((status) => `operational:${status}`),
  ...statuses.map((status) => `status:${status}`),
]);

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};

const stringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? Array.from(new Set(value.filter((entry): entry is string => typeof entry === 'string')))
    : [];

const readFilters = (value: unknown): InventoryLayoutFilters => {
  const source = asRecord(value);
  const typeValues = stringArray(source.types);
  const statusValues = stringArray(source.statuses)
    .filter((entry): entry is InventoryTypeStatus => inventoryTypeStatuses.includes(entry as InventoryTypeStatus));
  const stateValues = stringArray(source.states).filter((entry): entry is ItemState => states.includes(entry as ItemState));
  const operationValues = stringArray(source.operationalStatuses)
    .filter((entry): entry is OperationalStatus => operationalStatuses.includes(entry as OperationalStatus));
  const q = typeof source.q === 'string' ? source.q : typeof source.query === 'string' ? source.query : '';
  return {
    q,
    eb: typeof source.eb === 'string' ? source.eb : '',
    types: typeValues,
    statuses: statusValues,
    states: stateValues,
    operationalStatuses: operationValues,
  };
};

const readSnapshot = (value: unknown): InventoryLayoutSnapshot => {
  const record = asRecord(value);
  const legacy = !('snapshot' in record);
  const source = legacy ? record : asRecord(record.snapshot);
  const filters = readFilters(source.filters);
  const oldColumnNames: Record<string, ColumnKey> = {
    nrPatrimonio: 'nrPatrimonio',
    item: 'item',
    description: 'item',
    uuid: 'uuid',
    type: 'catalogCategory',
    catalogCategory: 'catalogCategory',
    cadastro: 'type',
    sgb: 'sgb',
    eb: 'eb',
    cidade: 'sgb',
    city: 'sgb',
    internalLocation: 'internalLocation',
    state: 'state',
    operationalStatus: 'operationalStatus',
    valor: 'valor',
    status: 'status',
    lastTimeTouched: 'lastTimeTouched',
  };
  const detailInput = stringArray(source.detailColumns ?? source.columns);
  const detailColumns = Array.from(new Set(detailInput
    .map((key) => legacy ? oldColumnNames[key] : key as ColumnKey)
    .filter((key): key is ColumnKey => key !== undefined && detailColumnOptions.has(key))));
  const groupColumns = stringArray(source.groupColumns)
    .filter((key): key is InventoryGroupColumnKey => groupColumnOptions.has(key));
  return {
    filters,
    groupColumns: (groupColumns.length ? groupColumns : defaultGroupColumns) as InventoryGroupColumnKey[],
    detailColumns: (['nrPatrimonio', ...(detailColumns.length ? detailColumns : defaultColumns)
      .filter((key) => key !== 'nrPatrimonio')]
      .filter((key, index, all) => all.indexOf(key) === index) as ColumnKey[]),
  };
};

const readLayouts = (userId: string) => {
  const raw = window.localStorage.getItem(currentKey(userId)) ?? window.localStorage.getItem(legacyKey(userId));
  const parsed: unknown = raw ? JSON.parse(raw) : [];
  const layouts = Array.isArray(parsed)
    ? parsed.flatMap((entry): SavedInventoryLayout[] => {
        const record = asRecord(entry);
        if (typeof record.id !== 'string' || typeof record.name !== 'string' || !record.name.trim()) return [];
        const now = new Date().toISOString();
        const updatedAt = typeof record.updatedAt === 'string' && Number.isFinite(Date.parse(record.updatedAt))
          ? record.updatedAt
          : now;
        const createdAt = typeof record.createdAt === 'string' && Number.isFinite(Date.parse(record.createdAt))
          ? record.createdAt
          : updatedAt;
        return [{
          id: record.id,
          name: record.name.trim().slice(0, 60),
          snapshot: readSnapshot(entry),
          createdAt,
          updatedAt,
        }];
      })
    : [];
  const defaultId = window.localStorage.getItem(`${currentKey(userId)}:default`)
    ?? window.localStorage.getItem(`${legacyKey(userId)}:default`)
    ?? layouts[0]?.id
    ?? null;
  return { layouts, defaultId };
};

const cloneSnapshot = (snapshot: InventoryLayoutSnapshot): InventoryLayoutSnapshot => ({
  filters: {
    ...snapshot.filters,
    types: [...snapshot.filters.types],
    statuses: [...snapshot.filters.statuses],
    states: [...snapshot.filters.states],
    operationalStatuses: [...snapshot.filters.operationalStatuses],
  },
  detailColumns: [...snapshot.detailColumns],
  groupColumns: [...snapshot.groupColumns],
});

const createId = () => `view-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function InventoryViewTemplates({ userId, snapshot, onApply, onApplyDefault, autoApplyDefault = false }: InventoryViewTemplatesProps) {
  const [layouts, setLayouts] = useState<SavedInventoryLayout[]>([]);
  const [defaultId, setDefaultId] = useState<string | null>(null);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const autoAppliedRef = useRef<string | null>(null);
  const applyRef = useRef(onApply);
  applyRef.current = onApply;

  useEffect(() => {
    setLoadedUserId(null);
    try {
      const stored = readLayouts(userId);
      setLayouts(stored.layouts);
      setDefaultId(stored.defaultId);
      setLoadError('');
    } catch {
      setLayouts([]);
      setDefaultId(null);
      setLoadError('Não foi possível acessar as visualizações salvas neste navegador.');
    }
    setLoadedUserId(userId);
  }, [userId]);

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

  useEffect(() => {
    if (loadedUserId !== userId || !autoApplyDefault || !defaultId) return;
    const marker = `${userId}:${defaultId}`;
    if (autoAppliedRef.current === marker) return;
    const layout = layouts.find((entry) => entry.id === defaultId);
    if (!layout) return;
    autoAppliedRef.current = marker;
    applyRef.current(cloneSnapshot(layout.snapshot));
  }, [autoApplyDefault, defaultId, layouts, loadedUserId, userId]);

  const persist = (nextLayouts: SavedInventoryLayout[], nextDefaultId: string | null) => {
    setLayouts(nextLayouts);
    setDefaultId(nextDefaultId);
    setLoadError('');
    try {
      window.localStorage.setItem(currentKey(userId), JSON.stringify(nextLayouts));
      window.localStorage.setItem(`${currentKey(userId)}:default`, nextDefaultId ?? '');
    } catch {
      setLoadError('Não foi possível salvar as visualizações neste navegador.');
    }
  };

  const saveNewLayout = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const now = new Date().toISOString();
    const layout: SavedInventoryLayout = {
      id: createId(),
      name: name.slice(0, 60),
      snapshot: cloneSnapshot(snapshot),
      createdAt: now,
      updatedAt: now,
    };
    const next = [layout, ...layouts];
    persist(next, defaultId ?? layout.id);
    setNewName('');
  };

  const applyLayout = (layout: SavedInventoryLayout) => {
    onApply(cloneSnapshot(layout.snapshot));
    setIsOpen(false);
  };

  const updateLayout = (layout: SavedInventoryLayout) => {
    const updated = { ...layout, snapshot: cloneSnapshot(snapshot), updatedAt: new Date().toISOString() };
    persist(layouts.map((entry) => entry.id === layout.id ? updated : entry), defaultId);
  };

  const renameLayout = (layout: SavedInventoryLayout) => {
    const result = window.prompt('Nome da visualização', layout.name);
    const name = result?.trim().slice(0, 60);
    if (!name) return;
    persist(layouts.map((entry) => entry.id === layout.id
      ? { ...entry, name, updatedAt: new Date().toISOString() }
      : entry), defaultId);
  };

  const removeLayout = (layout: SavedInventoryLayout) => {
    const remaining = layouts.filter((entry) => entry.id !== layout.id);
    const nextDefault = defaultId === layout.id ? remaining[0]?.id ?? null : defaultId;
    persist(remaining, nextDefault);
    setDeleteId(null);
  };

  const dateLabel = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(value));

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Visualizações salvas"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((current) => !current)}
        className={`inline-flex ${getControlHeightClass(ControlHeight.Medium)} items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      >
        <Icon name="dashboard" className="h-4 w-4" />
        Visualizações
        {layouts.length > 0 && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">{layouts.length}</span>}
      </button>

      {isOpen && loadedUserId === userId && (
        <section role="dialog" aria-label="Visualizações salvas" className="absolute right-0 top-[calc(100%+0.5rem)] z-50 flex max-h-[min(75vh,42rem)] w-80 max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
          <header className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Visualizações salvas</h2>
              <p className="mt-0.5 text-xs text-slate-500">Filtros e colunas salvos neste navegador</p>
            </div>
            <button type="button" aria-label="Fechar visualizações" onClick={() => setIsOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <Icon name="close" className="h-4 w-4" />
            </button>
          </header>

          {onApplyDefault && (
            <div className="border-b border-slate-100 p-3">
              <button
                type="button"
                onClick={() => {
                  onApplyDefault();
                  setIsOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-md border border-slate-200 bg-white px-3 py-2.5 text-left hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Icon name="check" className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-800">Default</span>
                  <span className="block text-xs text-slate-500">Restaurar filtros e colunas iniciais</span>
                </span>
              </button>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <form onSubmit={saveNewLayout} className="rounded-md bg-slate-50 p-3">
              <label htmlFor="inventory-layout-name" className="mb-1.5 block text-xs font-semibold text-slate-700">Salvar a visualização atual</label>
              <div className="flex gap-2">
                <input
                  id="inventory-layout-name"
                  value={newName}
                  maxLength={60}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Nome da visualização"
                  className={`${getControlHeightClass(ControlHeight.Medium)} min-w-0 flex-1 rounded-md border border-slate-200 bg-white px-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-[var(--color-focus)]`}
                />
                <Button type="submit" disabled={!newName.trim()} className="min-h-9 px-3 text-xs">Salvar</Button>
              </div>
            </form>

            {loadError && <p role="alert" className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">{loadError}</p>}
            {layouts.length === 0 ? (
              <p className="px-2 py-5 text-center text-sm text-slate-500">Nenhuma visualização salva ainda.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {layouts.map((layout) => (
                  <li key={layout.id} className="rounded-md border border-slate-200 p-3">
                    <button type="button" onClick={() => applyLayout(layout)} className="block w-full rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                      <span className="block truncate text-sm font-semibold text-slate-800">{layout.name}</span>
                      <span className="mt-1 block text-[11px] text-slate-400">
                        Atualizada em {dateLabel(layout.updatedAt)} · {layout.snapshot.detailColumns.length} colunas
                      </span>
                      {defaultId === layout.id && <span className="mt-1 inline-flex rounded bg-[var(--color-hover)] px-2 py-0.5 text-[10px] font-semibold text-primary">Abre automaticamente</span>}
                    </button>
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
                      <button type="button" onClick={() => applyLayout(layout)} className="rounded bg-[var(--color-hover)] px-2 py-1 text-xs font-semibold text-primary hover:opacity-80">Aplicar</button>
                      {defaultId !== layout.id && <button type="button" onClick={() => persist(layouts, layout.id)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100">Usar como padrão</button>}
                      <button type="button" onClick={() => updateLayout(layout)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100">Salvar alterações</button>
                      <button type="button" onClick={() => renameLayout(layout)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-slate-100">Renomear</button>
                      <button type="button" onClick={() => setDeleteId(layout.id)} className="rounded px-2 py-1 text-xs text-rose-700 hover:bg-rose-50">Excluir</button>
                    </div>
                    {deleteId === layout.id && (
                      <div className="mt-2 rounded-md border border-rose-200 bg-rose-50 p-2.5">
                        <p className="text-xs text-rose-800">Excluir “{layout.name}”?</p>
                        <div className="mt-2 flex justify-end gap-2">
                          <button type="button" onClick={() => setDeleteId(null)} className="rounded px-2 py-1 text-xs text-slate-600 hover:bg-white">Cancelar</button>
                          <button type="button" onClick={() => removeLayout(layout)} className="rounded border border-rose-300 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-white">Confirmar exclusão</button>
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
