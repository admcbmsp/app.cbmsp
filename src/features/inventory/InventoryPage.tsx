import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../../components/Icon';
import { Button, InputField as Input, SelectField as Select } from '../../library';
import { operationalStatusLabels, stateLabels, statusLabels } from '../../types/domain';
import {
  canCreateItems, canEditItem, formatCurrency, formatQuantity, getRoleLabel, getTypeIcon,
} from '../../utils/inventory';
import type { ColumnKey, InventoryPageProps, InventoryPageSummary } from './inventory.types';
import { AppIconButton } from '../shared/AppIconButton';
import { dash, formatDate } from '../shared/display';
import { columns, defaultColumns, operationalStatuses, states, statuses } from './inventory.constants';
import { NullableOperational, NullableState, StatusBadge } from './InventoryStatusBadges';
import { listAllProfileUnits } from '../../services/api';
import { useInventoryQuery } from './useInventoryQuery';

const resolveVisibleColumns = (saved: string[] | undefined): ColumnKey[] => {
  if (saved === undefined) return defaultColumns;
  const available = new Set(columns.map((column) => column.key));
  return saved.filter((key): key is ColumnKey => available.has(key as ColumnKey));
};

export function InventoryPage({ user, preferences, savePreferences, refreshKey, onError, openHistory, edit, approve, reject, create, exportPage }: InventoryPageProps) {
  const selectedEbPreference = preferences.inventory?.selectedEb ?? null;
  const {
    filters,
    page,
    setPage,
    currentResult,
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
  const [ebOptions, setEbOptions] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    listAllProfileUnits({ signal: controller.signal })
      .then((units) => {
        if (!active) return;
        const names = Array.from(new Set(
          units
            .map((unit) => unit.name.trim())
            .filter((name) => name.length > 0),
        )).sort((left, right) => left.localeCompare(right, 'pt-BR'));
        setEbOptions(names);
      })
      .catch((failure: unknown) => {
        if (active && !controller.signal.aborted) onError(failure);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [onError]);

  const [columnsVisible, setColumnsVisible] = useState(() =>
    resolveVisibleColumns(preferences.tables?.inventory?.visibleColumns),
  );
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const pageSummaries = useMemo(() => {
    const groups = new Map<string, InventoryPageSummary>();
    items.forEach((item) => {
      const name = item.description || item.type;
      const current = groups.get(name) ?? { count: 0, states: {} };

      current.count += 1;
      if (item.state) {
        current.states[item.state] = (current.states[item.state] ?? 0) + 1;
      }

      groups.set(name, current);
    });
    return Array.from(groups.entries()).sort((a, b) => b[1].count - a[1].count);
  }, [items]);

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

  const change = (key: keyof typeof filters, value: string) => {
    changeFilter(key, value);
    setSummaryOpen(false);
  };
  const toggleColumn = (key: ColumnKey) => {
    setColumnsVisible((current) => (
      current.includes(key)
        ? current.filter((value) => value !== key)
        : [...current, key]
    ));
  };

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
            Busca, filtros e paginação processados pelo backend.
          </p>
        </div>
        {canCreateItems(user.role) && (
          <Button onClick={create}>
            <Icon name="plus" className="h-4 w-4" />
            Novo item
          </Button>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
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
          <Select
            id="inventory-eb"
            label="EB"
            value={filters.eb}
            onChange={(event) => change('eb', event.target.value)}
          >
            <option value="">Todas as unidades</option>
            {filters.eb && !ebOptions.includes(filters.eb) && (
              <option value={filters.eb}>{filters.eb}</option>
            )}
            {ebOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </Select>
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
            <b className="text-slate-800">
              {formatQuantity(currentResult?.totalItems ?? 0)}
            </b>{' '}
            resultado(s)
          </span>
          <span>· {getRoleLabel(user.role)}</span>
          {hasFilters && (
            <Button variant="ghost" onClick={clearFilters} className="min-h-8 px-2 text-xs">
              Limpar filtros
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => exportPage(items, columnsVisible)}
            disabled={!items.length || loading}
            className="ml-auto min-h-9 px-3 text-xs"
          >
            <Icon name="download" className="h-3.5 w-3.5" />
            Exportar página
          </Button>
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
          {filters.q.trim().length >= 3 && (
            <Button
              variant="secondary"
              onClick={() => setSummaryOpen((value) => !value)}
              disabled={!items.length}
              className="min-h-9 px-3 text-xs"
            >
              {summaryOpen ? 'Ocultar resumo' : 'Resumir página'}
            </Button>
          )}
        </div>
      </section>

      {summaryOpen && (
        <section
          aria-label="Resumo da página"
          className="mt-4 rounded-2xl border border-primary bg-white p-5"
        >
          <p className="text-xs font-bold uppercase text-primary">Resumo desta página</p>
          <p className="mt-1 text-sm text-slate-500">
            {formatQuantity(items.length)} de {formatQuantity(currentResult?.totalItems ?? 0)} resultados.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pageSummaries.map(([name, summary]) => (
              <div key={name} className="rounded-xl bg-slate-50 p-4">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {summary.count} item(ns) ·{' '}
                  {states
                    .filter((state) => summary.states[state])
                    .map((state) => `${summary.states[state]} ${stateLabels[state]}`)
                    .join(', ') || 'condição não informada'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <p className="text-sm font-semibold">Bens cadastrados</p>
            <p className="mt-1 text-xs text-slate-500">
              {loading
                ? 'Consultando API…'
                : `Página ${currentResult?.totalPages ? currentResult.page + 1 : 0} de ${currentResult?.totalPages ?? 0} · ${currentResult?.totalItems ?? 0} resultado(s)`}
            </p>
          </div>
          <span className="text-xs text-slate-400">API</span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-[1100px] w-full text-left">
            <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                {columns
                  .filter((column) => columnsVisible.includes(column.key))
                  .map((column) => (
                    <th key={column.key} className="px-4 py-3">{column.label}</th>
                  ))}
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => (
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
                              <p className="mt-1 text-xs text-slate-400">
                                {dash(item.nrPatrimonio)}
                              </p>
                            </div>
                          </div>
                        )}
                        {key === 'uuid' && (
                          <span className="font-mono text-[11px] text-slate-500">{item.uuid}</span>
                        )}
                        {key === 'type' && item.type}
                        {key === 'sgb' && dash(item.sgb)}
                        {key === 'eb' && dash(item.eb)}
                        {key === 'internalLocation'
                          && dash(item.locationEntity?.path ?? item.internalLocation)}
                        {key === 'state' && <NullableState state={item.state} />}
                        {key === 'operationalStatus'
                          && <NullableOperational status={item.operationalStatus} />}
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
            </tbody>
          </table>
        </div>

        {!loading && !items.length && !error && (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold">Nenhum bem encontrado</p>
            <p className="mt-1 text-sm text-slate-500">Ajuste a pesquisa ou os filtros.</p>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4">
          <p className="text-xs text-slate-500">
            Exibindo {items.length} de {currentResult?.totalItems ?? 0} registros.
          </p>
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => setPage((value) => Math.max(0, value - 1))}
              disabled={page === 0 || loading}
              className="min-h-9 px-3 text-xs"
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              onClick={() => setPage((value) => value + 1)}
              disabled={loading || page + 1 >= (currentResult?.totalPages ?? 0)}
              className="min-h-9 px-3 text-xs"
            >
              Próxima
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
