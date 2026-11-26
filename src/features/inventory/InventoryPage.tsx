import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Button, InputField as Input, SelectField as Select } from '../../library';
import { operationalStatusLabels, statusLabels } from '../../types/domain';
import {
  canCreateItems, canEditItem, formatCurrency, formatQuantity, getRoleLabel, getTypeIcon,
} from '../../utils/inventory';
import type { ColumnKey, InventoryPageProps } from './inventory.types';
import { AppIconButton } from '../shared/AppIconButton';
import { dash, formatDate } from '../shared/display';
import { columns, defaultColumns, operationalStatuses, statuses } from './inventory.constants';
import { NullableOperational, NullableState, StatusBadge } from './InventoryStatusBadges';
import { ProfileUnitSelect } from '../profile/ProfileUnitSelect';
import { useInventoryQuery } from './useInventoryQuery';

interface InventoryGroup {
  catalogRecordId: string;
  name: string;
  total: number;
  operational: number;
}

const resolveVisibleColumns = (saved: string[] | undefined): ColumnKey[] => {
  if (saved === undefined) return defaultColumns;
  const available = new Set(columns.map((column) => column.key));
  return saved.filter((key): key is ColumnKey => available.has(key as ColumnKey));
};

const catalogGroupKey = (catalogRecordId: string, type: string) => catalogRecordId || `legacy:${type}`;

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
  const selectedEbPreference = preferences.inventory?.selectedEb ?? null;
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
    selectedEbPreference,
    refreshKey,
    onError,
    savePreferences,
  });
  const [columnsVisible, setColumnsVisible] = useState(() =>
    resolveVisibleColumns(preferences.tables?.inventory?.visibleColumns),
  );
  const [columnsOpen, setColumnsOpen] = useState(false);
  const groups = useMemo(() => {
    const grouped = new Map<string, InventoryGroup>();
    items.forEach((item) => {
      const key = catalogGroupKey(item.catalogRecordId, item.type);
      const current = grouped.get(key) ?? {
        catalogRecordId: key,
        name: item.type || item.description || 'Item sem nome',
        total: 0,
        operational: 0,
      };
      current.total += 1;
      if (item.operationalStatus === 'operacional') current.operational += 1;
      grouped.set(key, current);
    });
    return Array.from(grouped.values()).sort((left, right) =>
      left.name.localeCompare(right.name, 'pt-BR', { sensitivity: 'base' }),
    );
  }, [items]);

  const isDetailView = selectedCatalogRecordId !== null || selectedCatalogDescription !== null;
  const selectedGroup = groups.find((group) => selectedCatalogRecordId
    ? group.catalogRecordId === selectedCatalogRecordId
    : group.name === selectedCatalogDescription) ?? null;
  const detailItems = selectedGroup
    ? items.filter((item) => catalogGroupKey(item.catalogRecordId, item.type) === selectedGroup.catalogRecordId)
    : [];
  const displayedItems = isDetailView ? detailItems : items;
  const savedVisibleColumns = preferences.tables?.inventory?.visibleColumns;
  const visibleColumnsKey = columnsVisible.join('\u0000');
  const savedVisibleColumnsKey = savedVisibleColumns?.join('\u0000');

  useEffect(() => {
    setColumnsVisible(resolveVisibleColumns(savedVisibleColumns));
  }, [user.id, savedVisibleColumns]);

  useEffect(() => {
    if (savedVisibleColumnsKey === visibleColumnsKey) return;
    if (savedVisibleColumnsKey === undefined && visibleColumnsKey === defaultColumns.join('\u0000')) return;
    const timer = window.setTimeout(() => {
      void savePreferences({ tables: { inventory: { visibleColumns: columnsVisible } } }).catch(() => undefined);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [columnsVisible, visibleColumnsKey, savedVisibleColumnsKey, user.id, savePreferences]);

  const change = (key: keyof typeof filters, value: string) => changeFilter(key, value);
  const toggleColumn = (key: ColumnKey) => {
    setColumnsVisible((current) => (
      current.includes(key)
        ? current.filter((value) => value !== key)
        : [...current, key]
    ));
  };
  const openGroup = (group: InventoryGroup) => openCatalogItem(group.catalogRecordId, group.name);

  return (
    <>
      <section className="mb-7 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Consulta de inventário
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Estoque patrimonial
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-500">
            {isDetailView
              ? `Bens físicos de ${selectedCatalogDescription || selectedGroup?.name || 'item cadastrado'}.`
              : 'Itens cadastrados agrupados pelo catálogo, com seus totais operacionais.'}
          </p>
        </div>
        {canCreateItems(user.role) && (
          <Button onClick={create}>
            <Icon name="plus" className="h-4 w-4" />
            Novo item
          </Button>
        )}
      </section>

      <section aria-label="Filtros do inventário" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <Input
            id="inventory-q"
            label="Busca"
            maxLength={200}
            value={filters.q}
            onChange={(event) => change('q', event.target.value)}
            placeholder="Descrição, patrimônio ou catálogo"
          />
          <Select
            id="inventory-status"
            label="Status administrativo"
            value={filters.status}
            onChange={(event) => change('status', event.target.value)}
          >
            <option value="">Todos os status visíveis</option>
            {statuses
              .filter((value) => user.role !== 'reader' || value === 'active')
              .map((value) => (
                <option key={value} value={value}>{statusLabels[value]}</option>
              ))}
          </Select>
          <Select
            id="inventory-operational"
            label="Status operacional"
            value={filters.operationalStatus}
            onChange={(event) => change('operationalStatus', event.target.value)}
          >
            <option value="">Todos</option>
            {operationalStatuses.map((value) => (
              <option key={value} value={value}>{operationalStatusLabels[value]}</option>
            ))}
          </Select>
          <Input
            id="inventory-sgb"
            label="SGB"
            maxLength={120}
            value={filters.sgb}
            onChange={(event) => change('sgb', event.target.value)}
            placeholder="Filtrar SGB"
          />
          <ProfileUnitSelect
            id="inventory-eb"
            label="EB"
            className="relative"
            value={filters.eb}
            disabled={false}
            error=""
            onChange={(value) => change('eb', value)}
            onSelectionPendingChange={() => undefined}
            onApiError={onError}
            required={false}
            placeholder="Digite para buscar EB"
            description="Digite ao menos 3 caracteres para buscar unidades."
          />
          <Input
            id="inventory-location"
            label="Localização interna"
            maxLength={250}
            value={filters.internalLocation}
            onChange={(event) => change('internalLocation', event.target.value)}
            placeholder="Sala, depósito, viatura…"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <Icon name="filter" className="h-4 w-4" />
          <span>
            <b className="text-slate-800">{formatQuantity(items.length)}</b>{' '}
            bem(ns) físico(s) correspondente(s)
          </span>
          <span>· {getRoleLabel(user.role)}</span>
          {hasFilters && (
            <Button variant="ghost" onClick={clearFilters} className="min-h-8 px-2 text-xs">
              Limpar filtros
            </Button>
          )}
        </div>
      </section>

      {error && <p role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}

      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-sm font-semibold">{isDetailView ? 'Bens físicos' : 'Bens cadastrados'}</p>
            <p className="mt-1 text-xs text-slate-500">
              {loading
                ? 'Consultando API…'
                : isDetailView
                  ? `${formatQuantity(detailItems.length)} bem(ns) em ${selectedCatalogDescription || selectedGroup?.name || 'item cadastrado'}`
                  : `${formatQuantity(groups.length)} item(ns) cadastrado(s) · ${formatQuantity(items.length)} bem(ns) físico(s)`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isDetailView && (
              <div className="relative">
                <Button
                  variant="ghost"
                  aria-expanded={columnsOpen}
                  onClick={() => setColumnsOpen((value) => !value)}
                  className="min-h-9 px-3 text-xs"
                >
                  Colunas
                </Button>
                {columnsOpen && (
                  <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                    <div className="flex justify-between">
                      <b className="text-xs uppercase text-slate-500">Colunas</b>
                      <button
                        type="button"
                        onClick={() => setColumnsVisible(defaultColumns)}
                        className="text-xs font-bold text-primary"
                      >
                        Restaurar
                      </button>
                    </div>
                    <div className="mt-3 grid gap-2">
                      {columns.map((column) => (
                        <label
                          key={column.key}
                          className="flex items-center gap-2 text-xs text-slate-600"
                        >
                          <input
                            type="checkbox"
                            checked={columnsVisible.includes(column.key)}
                            onChange={() => toggleColumn(column.key)}
                          />
                          {column.label}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <Button
              variant="secondary"
              onClick={() => exportPage(displayedItems, columnsVisible)}
              disabled={!displayedItems.length || loading}
              className="min-h-9 px-3 text-xs"
            >
              <Icon name="download" className="h-3.5 w-3.5" />
              Exportar resultados
            </Button>
          </div>
        </div>

        {isDetailView && (
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-3">
            <Button variant="ghost" onClick={backToInventory} className="min-h-9 px-3 text-xs">
              Voltar aos itens cadastrados
            </Button>
            <span className="text-sm font-semibold text-slate-800">
              {selectedCatalogDescription || selectedGroup?.name || 'Item cadastrado'}
            </span>
          </div>
        )}

        {!isDetailView ? (
          <div className="overflow-x-auto">
            <table className="min-w-[620px] w-full text-left">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th scope="col" className="px-5 py-3">Item</th>
                  <th scope="col" className="px-5 py-3 text-center">Total</th>
                  <th scope="col" className="px-5 py-3 text-center">Operacional</th>
                  <th scope="col" className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groups.map((group) => (
                  <tr key={group.catalogRecordId} className="hover:bg-slate-50">
                    <th scope="row" className="px-5 py-4 text-left font-normal">
                      <button
                        type="button"
                        onClick={() => openGroup(group)}
                        className="text-left text-sm font-semibold text-slate-900 hover:text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        aria-label={`Abrir bens físicos de ${group.name}`}
                      >
                        {group.name}
                      </button>
                    </th>
                    <td className="px-5 py-4 text-center text-sm font-semibold text-slate-700">
                      {formatQuantity(group.total)}
                    </td>
                    <td className="px-5 py-4 text-center text-sm font-semibold text-emerald-700">
                      {formatQuantity(group.operational)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant="ghost"
                        onClick={() => openGroup(group)}
                        aria-label={`Ver itens físicos de ${group.name}`}
                        className="min-h-9 px-3 text-xs"
                      >
                        Ver itens
                      </Button>
                    </td>
                  </tr>
                ))}
                {!loading && groups.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-6 py-14 text-center">
                      <p className="text-sm font-semibold">Nenhum item encontrado</p>
                      <p className="mt-1 text-sm text-slate-500">Ajuste a pesquisa ou os filtros.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1100px] w-full text-left">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  {columns
                    .filter((column) => columnsVisible.includes(column.key))
                    .map((column) => (
                      <th key={column.key} scope="col" className="px-4 py-3">{column.label}</th>
                    ))}
                  <th scope="col" className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detailItems.map((item) => (
                  <tr key={item.uuid} className="hover:bg-slate-50">
                    {columns
                      .filter((column) => columnsVisible.includes(column.key))
                      .map(({ key }) => (
                        <td key={key} className="px-4 py-4">
                          {key === 'item' && (
                            <div className="flex min-w-[220px] items-center gap-3">
                              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[10px] font-bold text-slate-500">
                                {getTypeIcon(item.type)}
                              </span>
                              <div>
                                <p className="max-w-[250px] truncate text-sm font-semibold">
                                  {item.description || item.type}
                                </p>
                                <p className="mt-1 text-xs text-slate-400">{dash(item.nrPatrimonio)}</p>
                              </div>
                            </div>
                          )}
                          {key === 'uuid' && (
                            <span className="font-mono text-[11px] text-slate-500">{item.uuid}</span>
                          )}
                          {key === 'type' && item.type}
                          {key === 'sgb' && dash(item.sgb)}
                          {key === 'eb' && dash(item.eb)}
                          {key === 'internalLocation' && dash(item.locationEntity?.path ?? item.internalLocation)}
                          {key === 'state' && <NullableState state={item.state} />}
                          {key === 'operationalStatus' && <NullableOperational status={item.operationalStatus} />}
                          {key === 'quantidade' && formatQuantity(item.quantidade)}
                          {key === 'valor' && (item.valor === null ? '—' : formatCurrency(item.valor))}
                          {key === 'status' && <StatusBadge status={item.status} />}
                          {key === 'lastTimeTouched' && formatDate(item.lastTimeTouched)}
                        </td>
                      ))}
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-1">
                        <AppIconButton label="Ver histórico" onClick={() => openHistory(item)}>
                          <Icon name="history" className="h-4 w-4" />
                        </AppIconButton>
                        {canEditItem(user.role) && (
                          <AppIconButton label="Editar item" onClick={() => edit(item)}>
                            <Icon name="edit" className="h-4 w-4" />
                          </AppIconButton>
                        )}
                        {user.role === 'adm' && item.status === 'pending' && (
                          <>
                            <AppIconButton
                              label="Aprovar item"
                              onClick={() => approve(item)}
                              className="text-emerald-600"
                            >
                              <Icon name="check" className="h-4 w-4" />
                            </AppIconButton>
                            <AppIconButton
                              label="Rejeitar item"
                              onClick={() => reject(item)}
                              className="text-rose-600"
                            >
                              <Icon name="close" className="h-4 w-4" />
                            </AppIconButton>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {!loading && detailItems.length === 0 && (
                  <tr>
                    <td colSpan={columns.filter((column) => columnsVisible.includes(column.key)).length + 1} className="px-6 py-14 text-center">
                      <p className="text-sm font-semibold">Nenhum bem físico encontrado</p>
                      <p className="mt-1 text-sm text-slate-500">Ajuste a pesquisa ou os filtros.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
          {isDetailView
            ? `Exibindo ${formatQuantity(detailItems.length)} bem(ns) físico(s)${selectedCatalogDescription || selectedGroup?.name ? ` de ${selectedCatalogDescription || selectedGroup?.name}` : ''}.`
            : `Exibindo ${formatQuantity(groups.length)} item(ns) cadastrado(s) e ${formatQuantity(items.length)} bem(ns) físico(s).`}
        </div>
      </section>
    </>
  );
}
