import { useCallback, useEffect, useMemo, useState } from 'react';
import { DynamicDataTable } from '../../components/DynamicDataTable';
import type { DynamicDataTableColumn, MobileChipTone } from '../../components/DynamicDataTable';
import { FilterDropdown } from '../../components/FilterDropdown';
import type { TableAction } from '../../components/TableActionMenu';
import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import type { InventoryItemDto as InventoryItem } from '../../services/api/dto';
import { operationalStatusLabels, stateLabels, statusLabels } from '../../types/domain';
import type { ItemState, ItemStatus, OperationalStatus } from '../../types/domain';
import {
  canCreateItems, canEditItem, formatCurrency, formatQuantity, getTypeIcon,
} from '../../utils/inventory';
import { dash, formatDate } from '../shared/display';
import { columns, defaultColumns, defaultGroupColumns, operationalStatuses, states, statuses } from './inventory.constants';
import type { ColumnKey, InventoryGroupColumnKey, InventoryPageProps } from './inventory.types';
import { InventoryViewTemplates } from './InventoryViewTemplates';
import type { InventoryLayoutSnapshot } from './InventoryViewTemplates';
import { NullableOperational, NullableState, StatusBadge } from './InventoryStatusBadges';
import { useInventoryQuery } from './useInventoryQuery';

interface InventoryGroup {
  catalogRecordId: string;
  name: string;
  category: string | null;
  items: InventoryItem[];
}

interface MultiFilters {
  types: string[];
  statuses: ItemStatus[];
  states: ItemState[];
  operationalStatuses: OperationalStatus[];
}

const emptyMultiFilters: MultiFilters = {
  types: [],
  statuses: [],
  states: [],
  operationalStatuses: [],
};

const resolveVisibleColumns = (saved: string[] | undefined): ColumnKey[] => {
  if (saved === undefined) return [...defaultColumns];
  const available = new Set(columns.map((column) => column.key));
  const selected = saved.filter((key): key is ColumnKey => available.has(key as ColumnKey));
  return ['nrPatrimonio', ...selected.filter((key) => key !== 'nrPatrimonio')];
};

const catalogGroupKey = (catalogRecordId: string, type: string) => catalogRecordId || `legacy:${type}`;

const normalizeSearchText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

const catalogCategoryFor = (item: InventoryItem) => item.catalogCategory === undefined
  ? item.type
  : item.catalogCategory?.trim() || 'Sem tipo informado';

const operationalStatusMobileChipTones: Record<OperationalStatus, MobileChipTone> = {
  operacional: 'success',
  'em-manutencao': 'warning',
  inservivel: 'error',
  'em-transito': 'primary',
};

const itemStatusMobileChipTones: Record<ItemStatus, MobileChipTone> = {
  active: 'success',
  pending: 'warning',
  rejected: 'error',
  deactivated: 'neutral',
};

const inventoryGroupColumns: DynamicDataTableColumn<InventoryGroup, InventoryGroupColumnKey>[] = [
  {
    key: 'description',
    label: 'Item',
    align: 'start',
    locked: true,
    sortValue: (group) => group.name,
    renderCell: (group) => <span className="font-medium text-foreground">{group.name}</span>,
  },
  {
    key: 'total',
    label: 'Total',
    numeric: true,
    mobileChipTone: 'primary',
    sortValue: (group) => group.items.length,
    renderCell: (group) => <span className="font-semibold tabular-nums text-foreground">{formatQuantity(group.items.length)}</span>,
  },
  ...operationalStatuses.map((status) => ({
    key: `operational:${status}` as InventoryGroupColumnKey,
    label: operationalStatusLabels[status],
    numeric: true,
    mobileChipTone: operationalStatusMobileChipTones[status],
    sortValue: (group: InventoryGroup) => group.items.filter((item) => item.operationalStatus === status).length,
    renderCell: (group: InventoryGroup) => <span className="tabular-nums text-foreground">{formatQuantity(group.items.filter((item) => item.operationalStatus === status).length)}</span>,
  })),
  ...statuses.map((status) => ({
    key: `status:${status}` as InventoryGroupColumnKey,
    label: statusLabels[status],
    numeric: true,
    mobileChipTone: itemStatusMobileChipTones[status],
    sortValue: (group: InventoryGroup) => group.items.filter((item) => item.status === status).length,
    renderCell: (group: InventoryGroup) => <span className="tabular-nums text-foreground">{formatQuantity(group.items.filter((item) => item.status === status).length)}</span>,
  })),
];

const resolveVisibleGroupColumns = (saved: string[] | undefined): InventoryGroupColumnKey[] => {
  if (saved === undefined) return [...defaultGroupColumns];
  const available = new Set(inventoryGroupColumns.map((column) => column.key));
  const selected = saved.filter((key): key is InventoryGroupColumnKey => available.has(key as InventoryGroupColumnKey));
  return ['description', ...selected.filter((key) => key !== 'description')];
};

export function InventoryPage({
  user,
  preferences,
  savePreferences,
  refreshKey,
  onError,
  openHistory,
  edit,
  approve,
  reject,
  create,
  exportPage,
  selectedCatalogRecordId,
  selectedCatalogDescription,
  openCatalogItem,
  backToInventory,
}: InventoryPageProps) {
  const {
    filters,
    items,
    loading,
    error,
    hasFilters,
    changeFilter,
    clearFilters,
  } = useInventoryQuery({
    userId: user.id,
    userRole: user.role,
    refreshKey,
    onError,
  });
  const [multiFilters, setMultiFilters] = useState<MultiFilters>(emptyMultiFilters);
  const [columnsVisible, setColumnsVisible] = useState(() =>
    resolveVisibleColumns(preferences.tables?.inventory?.visibleColumns),
  );
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [groupColumnsVisible, setGroupColumnsVisible] = useState<InventoryGroupColumnKey[]>(() => [...defaultGroupColumns]);
  const [groupColumnControlTarget, setGroupColumnControlTarget] = useState<HTMLDivElement | null>(null);
  const [detailColumnControlTarget, setDetailColumnControlTarget] = useState<HTMLDivElement | null>(null);
  const filterToggleId = 'inventory-filter-options';

  const groups = useMemo(() => {
    const grouped = new Map<string, InventoryGroup>();
    const normalizedQuery = normalizeSearchText(filters.q.trim());
    const filteredItems = items.filter((item) => {
      const matchesCatalog = !normalizedQuery || normalizeSearchText(item.type ?? '').includes(normalizedQuery);
      const matchesType = multiFilters.types.length === 0 || multiFilters.types.includes(catalogCategoryFor(item));
      const matchesStatus = multiFilters.statuses.length === 0 || multiFilters.statuses.includes(item.status);
      const matchesState = multiFilters.states.length === 0 || (item.state !== null && multiFilters.states.includes(item.state));
      const matchesOperation = multiFilters.operationalStatuses.length === 0
        || (item.operationalStatus !== null && multiFilters.operationalStatuses.includes(item.operationalStatus));
      return matchesCatalog && matchesType && matchesStatus && matchesState && matchesOperation;
    });

    filteredItems.forEach((item) => {
      const key = catalogGroupKey(item.catalogRecordId, item.type);
      const current = grouped.get(key) ?? {
        catalogRecordId: key,
        name: item.type || item.description || 'Item sem nome',
        category: item.catalogCategory ?? null,
        items: [],
      };
      current.items.push(item);
      grouped.set(key, current);
    });
    return Array.from(grouped.values()).sort((left, right) =>
      left.name.localeCompare(right.name, 'pt-BR', { sensitivity: 'base' }),
    );
  }, [filters.q, items, multiFilters]);

  const filteredItems = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const isDetailView = selectedCatalogRecordId !== null || selectedCatalogDescription !== null;
  const selectedGroup = groups.find((group) => selectedCatalogRecordId
    ? group.catalogRecordId === selectedCatalogRecordId
    : group.name === selectedCatalogDescription) ?? null;
  const detailItems = selectedGroup ? selectedGroup.items : [];
  const displayedItems = isDetailView ? detailItems : filteredItems;

  const savedVisibleColumns = preferences.tables?.inventory?.visibleColumns;
  const visibleColumnsKey = columnsVisible.join('|');
  const savedVisibleColumnsKey = savedVisibleColumns?.join('|');

  useEffect(() => {
    setColumnsVisible(resolveVisibleColumns(savedVisibleColumns));
  }, [user.id, savedVisibleColumns]);

  useEffect(() => {
    if (savedVisibleColumnsKey === visibleColumnsKey) return;
    if (savedVisibleColumnsKey === undefined && visibleColumnsKey === defaultColumns.join('|')) return;
    const timer = window.setTimeout(() => {
      void savePreferences({ tables: { inventory: { visibleColumns: columnsVisible } } }).catch(() => undefined);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [columnsVisible, visibleColumnsKey, savedVisibleColumnsKey, user.id, savePreferences]);

  const availableTypes = useMemo(() => Array.from(new Set(items
    .map(catalogCategoryFor)
    .filter((value): value is string => Boolean(value?.trim()))))
    .sort((left, right) => left.localeCompare(right, 'pt-BR', { sensitivity: 'base' })), [items]);

  const suggestions = useMemo(() => {
    const query = normalizeSearchText(filters.q.trim());
    if (query.length < 3) return [];
    const counts = new Map<string, number>();
    items.forEach((item) => {
      const catalogName = item.type?.trim();
      if (catalogName && normalizeSearchText(catalogName).includes(query)) {
        counts.set(catalogName, (counts.get(catalogName) ?? 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], 'pt-BR'))
      .slice(0, 6);
  }, [filters.q, items]);

  const updateMultiFilter = <Key extends keyof MultiFilters>(key: Key, values: string[]) => {
    setMultiFilters((current) => ({ ...current, [key]: values }) as MultiFilters);
  };

  const change = (key: keyof typeof filters, value: string) => changeFilter(key, value);

  const clearAllFilters = () => {
    clearFilters();
    setMultiFilters(emptyMultiFilters);
  };

  const activeFilterGroups = [
    multiFilters.types.length > 0,
    multiFilters.statuses.length > 0,
    multiFilters.states.length > 0,
    multiFilters.operationalStatuses.length > 0,
  ].filter(Boolean).length;
  const hasAnyFilters = hasFilters || activeFilterGroups > 0;

  const openGroup = (group: InventoryGroup) => openCatalogItem(group.catalogRecordId, group.name);

  const detailTableColumns = useMemo<DynamicDataTableColumn<InventoryItem, ColumnKey>[]>(() => [
    {
      key: 'nrPatrimonio',
      label: 'Número de patrimônio',
      locked: true,
      align: 'start',
      mobileChipTone: 'primary',
      sortValue: (item) => item.nrPatrimonio,
      renderCell: (item) => <span className="font-mono text-xs">{dash(item.nrPatrimonio)}</span>,
    },
    {
      key: 'type',
      label: 'Descrição do cadastro',
      align: 'start',
      sortValue: (item) => item.type,
      renderCell: (item) => item.type,
    },
    {
      key: 'catalogCategory',
      label: 'Tipo',
      align: 'start',
      sortValue: (item) => item.catalogCategory ?? '',
      renderCell: (item) => dash(item.catalogCategory),
    },
    { key: 'uuid', label: 'UUID', sortValue: (item) => item.uuid, renderCell: (item) => <span className="font-mono text-[11px]">{item.uuid}</span> },
    { key: 'sgb', label: 'SGB', sortValue: (item) => item.sgb, renderCell: (item) => dash(item.sgb) },
    { key: 'eb', label: 'EB', sortValue: (item) => item.eb, renderCell: (item) => dash(item.eb) },
    { key: 'internalLocation', label: 'Localização interna', align: 'start', sortValue: (item) => item.locationEntity?.path ?? item.internalLocation, renderCell: (item) => dash(item.locationEntity?.path ?? item.internalLocation) },
    { key: 'state', label: 'Estado', sortValue: (item) => item.state, renderCell: (item) => <NullableState state={item.state} /> },
    { key: 'operationalStatus', label: 'Operação', sortValue: (item) => item.operationalStatus, mobileChipTone: 'success', renderCell: (item) => <NullableOperational status={item.operationalStatus} /> },
    { key: 'quantidade', label: 'Quantidade visível', numeric: true, sortValue: (item) => item.quantidade, renderCell: (item) => formatQuantity(item.quantidade) },
    { key: 'valor', label: 'Valor estimado', numeric: true, sortValue: (item) => item.valor, renderCell: (item) => item.valor === null ? '—' : formatCurrency(item.valor) },
    { key: 'status', label: 'Cadastro', sortValue: (item) => item.status, mobileChipTone: 'neutral', renderCell: (item) => <StatusBadge status={item.status} /> },
    { key: 'lastTimeTouched', label: 'Última movimentação', sortValue: (item) => item.lastTimeTouched, renderCell: (item) => formatDate(item.lastTimeTouched) },
  ], []);

  const getItemActions = (item: InventoryItem): TableAction[] => [
    { key: 'history', label: 'Ver histórico', icon: 'history', onSelect: () => openHistory(item) },
    ...(canEditItem(user.role)
      ? [{ key: 'edit', label: 'Editar item', icon: 'edit' as const, onSelect: () => edit(item) }]
      : []),
    ...(user.role === 'adm' && item.status === 'pending'
      ? [
          { key: 'approve', label: 'Aprovar item', icon: 'check' as const, tone: 'success' as const, onSelect: () => approve(item) },
          { key: 'reject', label: 'Rejeitar item', icon: 'close' as const, tone: 'danger' as const, onSelect: () => reject(item) },
        ]
      : []),
  ];

  const layoutSnapshot = useMemo<InventoryLayoutSnapshot>(() => ({
    groupColumns: [...groupColumnsVisible],
    filters: {
      q: filters.q,
      types: [...multiFilters.types],
      statuses: [...multiFilters.statuses],
      states: [...multiFilters.states],
      operationalStatuses: [...multiFilters.operationalStatuses],
    },
    detailColumns: [...columnsVisible],
  }), [columnsVisible, filters, groupColumnsVisible, multiFilters]);

  const isDefaultFilterState = !filters.q
    && !filters.status
    && !filters.operationalStatus
    && multiFilters.types.length === 0
    && multiFilters.statuses.length === 0
    && multiFilters.states.length === 0
    && multiFilters.operationalStatuses.length === 0;

  const applyLayout = useCallback((snapshot: InventoryLayoutSnapshot) => {
    changeFilter('q', snapshot.filters.q);
    changeFilter('status', '');
    changeFilter('operationalStatus', '');
    setMultiFilters({
      types: [...snapshot.filters.types],
      statuses: [...snapshot.filters.statuses],
      states: [...snapshot.filters.states],
      operationalStatuses: [...snapshot.filters.operationalStatuses],
    });
    setColumnsVisible(resolveVisibleColumns(snapshot.detailColumns));
    setGroupColumnsVisible(resolveVisibleGroupColumns(snapshot.groupColumns));
    if (selectedCatalogRecordId !== null || selectedCatalogDescription !== null) backToInventory();
  }, [backToInventory, changeFilter, selectedCatalogDescription, selectedCatalogRecordId]);

  const clearButton = hasAnyFilters ? (
    <Button variant="ghost" onClick={clearAllFilters} className="min-h-9 px-3 text-sm">
      Limpar
    </Button>
  ) : null;

  const isReader = user.role === 'reader';
  const visibleStatuses = statuses.filter((status) => !isReader || status === 'active');

  return (
    <>
      <section className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 hidden text-xs font-bold uppercase tracking-[0.18em] text-primary sm:block">Consulta de ativos</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Consulta de Ativos</h1>
          <p className="mt-2 hidden max-w-2xl text-sm text-slate-500 sm:block">
            {isDetailView
              ? `Bens físicos de ${selectedCatalogDescription || selectedGroup?.name || 'item cadastrado'}.`
              : 'Consulte os totais por descrição e abra um item para ver seus patrimônios.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-label="Exportar inventário"
            title="Exportar inventário"
            onClick={() => exportPage(displayedItems, columnsVisible)}
            disabled={!displayedItems.length || loading}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Icon name="download" className="h-4 w-4" />
          </button>
          <InventoryViewTemplates
            userId={user.id}
            snapshot={layoutSnapshot}
            onApply={applyLayout}
            autoApplyDefault={!isDetailView && isDefaultFilterState}
          />
          {canCreateItems(user.role) && (
            <Button onClick={create} className="min-h-10">
              <Icon name="plus" className="h-4 w-4" />
              Novo item
            </Button>
          )}
        </div>
      </section>

      {!isDetailView && (
        <section aria-label="Filtros do inventário" className="mb-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[16rem] flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="inventory-q"
                aria-label="Cadastro/registro"
                list="inventory-catalog-suggestions"
                maxLength={200}
                value={filters.q}
                onChange={(event) => change('q', event.target.value)}
                placeholder="Buscar pelo cadastro/registro..."
                className="h-10 w-full rounded-md border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-[var(--color-focus)]"
              />
              <datalist id="inventory-catalog-suggestions">
                {suggestions.map(([catalogName, count]) => (
                  <option key={catalogName} value={catalogName} label={`${count} bem(ns)`} />
                ))}
              </datalist>
            </div>
            <button
              type="button"
              aria-label={filtersExpanded ? 'Ocultar filtros' : 'Mostrar filtros'}
              aria-expanded={filtersExpanded}
              aria-controls={filterToggleId}
              onClick={() => setFiltersExpanded((current) => !current)}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50 sm:hidden"
            >
              <Icon name="filter" className="h-4 w-4" />
              Filtros{activeFilterGroups > 0 ? ` · ${activeFilterGroups}` : ''}
            </button>
            <div id={filterToggleId} className={`${filtersExpanded ? 'flex' : 'hidden'} flex-wrap items-center gap-2 sm:flex`}>
              <div ref={setGroupColumnControlTarget} className="shrink-0" />
              <FilterDropdown
                id="inventory-type-filter"
                label="Tipo"
                options={availableTypes.map((value) => ({ value, label: value }))}
                selectedValues={multiFilters.types}
                onChange={(values) => updateMultiFilter('types', values)}
              />
              <FilterDropdown
                id="inventory-status-filter"
                label="Cadastro"
                options={visibleStatuses.map((value) => ({ value, label: statusLabels[value] }))}
                selectedValues={multiFilters.statuses}
                onChange={(values) => updateMultiFilter('statuses', values)}
              />
              <FilterDropdown
                id="inventory-state-filter"
                label="Estado"
                options={states.map((value) => ({ value, label: stateLabels[value] }))}
                selectedValues={multiFilters.states}
                onChange={(values) => updateMultiFilter('states', values)}
              />
              <FilterDropdown
                id="inventory-operational-filter"
                label="Operação"
                options={operationalStatuses.map((value) => ({ value, label: operationalStatusLabels[value] }))}
                selectedValues={multiFilters.operationalStatuses}
                onChange={(values) => updateMultiFilter('operationalStatuses', values)}
              />
              {clearButton}
            </div>
          </div>
        </section>
      )}

      {error && <p role="alert" className="mb-4 text-sm text-rose-700">{error}</p>}

      <section aria-label={isDetailView ? 'Bens físicos' : 'Bens cadastrados'} className="mt-3 min-w-0 sm:mt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 sm:mb-3 sm:gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-950">{isDetailView ? 'Bens físicos' : 'Bens cadastrados'}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {loading
                ? 'Consultando inventário…'
                : isDetailView
                  ? `${formatQuantity(detailItems.length)} patrimônio(s) em ${selectedCatalogDescription || selectedGroup?.name || 'item cadastrado'}`
                  : `${formatQuantity(groups.length)} descrição(ões) · ${formatQuantity(filteredItems.length)} patrimônio(s) filtrado(s) de ${formatQuantity(items.length)} visível(is).`}
            </p>
          </div>
          {isDetailView && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={backToInventory} className="min-h-9 px-3 text-sm">
                Voltar aos itens cadastrados
              </Button>
              <div ref={setDetailColumnControlTarget} className="relative" />
            </div>
          )}
        </div>

        {!isDetailView ? (
          <DynamicDataTable<InventoryGroup, InventoryGroupColumnKey>
            ariaLabel="Patrimônios por descrição"
            rows={groups}
            columns={inventoryGroupColumns}
            mobileCardLayout="summary-chips"
            visibleColumnKeys={groupColumnsVisible}
            defaultColumnKeys={defaultGroupColumns}
            onVisibleColumnKeysChange={setGroupColumnsVisible}
            columnControlTarget={groupColumnControlTarget}
            getRowKey={(group) => group.catalogRecordId}
            getRowLabel={(group) => `Abrir patrimônios de ${group.name}`}
            onRowClick={openGroup}
            getActionMenuLabel={(group) => `Ações para ${group.name}`}
            getActions={(group): TableAction[] => [{
              key: 'open',
              label: 'Abrir patrimônios',
              icon: 'eye',
              onSelect: () => openGroup(group),
            }]}
            emptyState={loading
              ? <p className="p-8 text-center text-sm text-slate-500">Consultando inventário…</p>
              : <p className="p-8 text-center text-sm text-slate-500">Nenhum cadastro encontrado. Ajuste a busca ou os filtros.</p>}
          />
        ) : (
          <DynamicDataTable<InventoryItem, ColumnKey>
            ariaLabel="Bens físicos do cadastro selecionado"
            rows={detailItems}
            columns={detailTableColumns}
            visibleColumnKeys={columnsVisible}
            defaultColumnKeys={defaultColumns}
            onVisibleColumnKeysChange={setColumnsVisible}
            getRowKey={(item) => item.uuid}
            getRowLabel={(item) => `${item.description || item.type} · ${dash(item.nrPatrimonio)}`}
            getActionMenuLabel={(item) => `Ações do bem ${item.nrPatrimonio || item.uuid}`}
            getActions={getItemActions}
            pagination
            mobileCardLayout="detail-grid"
            columnControlTarget={detailColumnControlTarget}
            emptyState={loading ? <p className="p-8 text-center text-sm text-slate-500">Consultando inventário…</p> : <p className="p-8 text-center text-sm text-slate-500">Nenhum bem físico encontrado para este cadastro.</p>}
          />
        )}
      </section>

      <div className="sr-only" aria-live="polite">
        {isDetailView ? `${detailItems.length} bens físicos` : `${groups.length} itens cadastrados`}
      </div>

    </>
  );
}
