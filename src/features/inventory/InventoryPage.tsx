import { useCallback, useEffect, useMemo, useState } from 'react';
import { DynamicDataTable } from '../../components/DynamicDataTable';
import type { DynamicDataTableColumn, MobileChipTone } from '../../components/DynamicDataTable';
import { DateRangeFilter } from '../../components/DateRangeFilter';
import { FilterDropdown } from '../../components/FilterDropdown';
import type { TableAction } from '../../components/TableActionMenu';
import { Icon } from '../../components/Icon';
import { Badge, Button } from '../../library';
import {
  listAllInventory,
  listAllInventoryTypes,
  listMyInventoryTypeRequests,
  listRejectedInventoryTypeRequests,
} from '../../services/api';
import { inventoryTypeNameOf } from '../../services/api/dto';
import type {
  InventoryItemDto as InventoryItem,
  InventoryQueryDto,
  InventoryTypeDto,
} from '../../services/api/dto';
import { inventoryTypeStatusLabels, operationalStatusLabels, stateLabels, statusLabels, visibleItemStatusesByRole } from '../../types/domain';
import type { InventoryTypeStatus, ItemState, ItemStatus, OperationalStatus } from '../../types/domain';
import {
  canEditItem, formatCurrency, formatQuantity,
} from '../../utils/inventory';
import { dash, errorText, formatDate } from '../shared/display';
import { columns, defaultColumns, defaultGroupColumns, inventoryTypeStatuses, operationalStatuses, states, statuses } from './inventory.constants';
import type { ColumnKey, InventoryGroupColumnKey, InventoryPageProps } from './inventory.types';
import { InventoryViewTemplates } from './InventoryViewTemplates';
import { ProfileUnitSelect } from '../profile/ProfileUnitSelect';
import type { InventoryLayoutSnapshot } from './InventoryViewTemplates';
import { InventoryTypeStatusBadge, NullableOperational, NullableState, StatusBadge } from './InventoryStatusBadges';
import { useInventoryQuery } from './useInventoryQuery';
import { getAppRouteStatus, updateAppRouteUrl } from '../../utils/appRouting';
import { ControlHeight, getControlHeightClass } from '../../library/utils/controlHeight';

interface InventoryGroup {
  inventoryTypeId: string;
  name: string;
  category: string | null;
  items: InventoryItem[];
  registrationStatuses: InventoryTypeStatus[];
  typeRecordStatus: InventoryTypeStatus | null;
  typeRecord: InventoryTypeDto | null;
  activeItemCount: number;
  pendingItemCount: number;
  hasPhysicalItems: boolean;
}

function blockingItemsDescription(activeItems: number, pendingItems: number) {
  const counts = [
    ...(activeItems > 0 ? [`${activeItems} ${activeItems === 1 ? 'bem ativo' : 'bens ativos'}`] : []),
    ...(pendingItems > 0 ? [`${pendingItems} ${pendingItems === 1 ? 'bem pendente' : 'bens pendentes'}`] : []),
  ];
  return `Bloqueado: ${counts.join(' e ')}.`;
}

interface MultiFilters {
  types: string[];
  statuses: InventoryTypeStatus[];
  states: ItemState[];
  operationalStatuses: OperationalStatus[];
}

interface ActiveFilterChip {
  key: string;
  label: string;
  remove: () => void;
}

const emptyMultiFilters: MultiFilters = {
  types: [],
  statuses: [],
  states: [],
  operationalStatuses: [],
};

type DetailFilterKey = 'eb';
type DetailMultiFilterKey = 'operationalStatuses' | 'statuses' | 'states';

interface DetailFilters {
  eb: string;
  operationalStatuses: string[];
  statuses: string[];
  lastTimeTouchedFrom: string;
  lastTimeTouchedTo: string;
  states: string[];
}

const emptyDetailFilters: DetailFilters = {
  eb: '',
  operationalStatuses: [],
  statuses: [],
  lastTimeTouchedFrom: '',
  lastTimeTouchedTo: '',
  states: [],
};

const defaultDetailFilters = (profileUnit: string | null | undefined): DetailFilters => ({
  ...emptyDetailFilters,
  eb: profileUnit?.trim() ?? '',
});

const emptyInventoryItems: InventoryItem[] = [];

const noValueFilter = '__not_informed__';

const filterOptionValue = (value: string | number | null | undefined) =>
  value === null || value === undefined || value === '' ? noValueFilter : `value:${String(value)}`;

const selectedFilterQueryValue = (selected: string) => {
  if (!selected) return undefined;
  if (selected === noValueFilter) return '__null__';
  return selected.startsWith('value:') ? selected.slice('value:'.length) : selected;
};

const selectedFilterQueryValues = (selected: string[]) =>
  selected.map(selectedFilterQueryValue).filter((value): value is string => value !== undefined);

const makeFilterOptions = (
  values: readonly (string | number | null | undefined)[],
  formatLabel: (value: string | number) => string = String,
) => {
  const labelsByValue = new Map<string, string>();
  values.forEach((value) => {
    const optionValue = filterOptionValue(value);
    if (labelsByValue.has(optionValue)) return;
    labelsByValue.set(optionValue, optionValue === noValueFilter
      ? 'Não informado'
      : formatLabel(value as string | number));
  });

  return Array.from(labelsByValue, ([value, label]) => ({ value, label }))
    .sort((left, right) => {
      if (left.value === noValueFilter) return 1;
      if (right.value === noValueFilter) return -1;
      return left.label.localeCompare(right.label, 'pt-BR', { numeric: true, sensitivity: 'base' });
    });
};

const filterOptionLabel = (options: readonly { value: string; label: string }[], selected: string) => {
  const option = options.find(({ value }) => value === selected);
  if (option) return option.label;
  if (selected === noValueFilter) return 'Não informado';
  return selectedFilterQueryValue(selected) ?? selected;
};

const formatCalendarDate = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })
  .format(new Date(`${value}T12:00:00`));

const resolveVisibleColumns = (saved: string[] | undefined): ColumnKey[] => {
  if (saved === undefined) return [...defaultColumns];
  const available = new Set(columns.map((column) => column.key));
  const selected = saved.filter((key): key is ColumnKey => available.has(key as ColumnKey));
  return ['nrPatrimonio', ...selected.filter((key) => key !== 'nrPatrimonio')];
};

const inventoryTypeKey = (inventoryTypeId: string | undefined, type: string) => inventoryTypeId || `legacy:${type}`;

const normalizeSearchText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

const catalogCategoryFor = (item: InventoryItem) => item.catalogCategory === undefined
  ? inventoryTypeNameOf(item)
  : item.catalogCategory?.trim() || 'Sem tipo informado';

const inventoryTypeStatus = (status: InventoryTypeDto['approvalStatus']): InventoryTypeStatus =>
  status === 'approved' ? 'active' : status;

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
  written_off: 'neutral',
};

const inventoryGroupColumns: DynamicDataTableColumn<InventoryGroup, InventoryGroupColumnKey>[] = [
  {
    key: 'description',
    label: 'Tipo de bem',
    align: 'start',
    locked: true,
    sortValue: (group) => group.name,
    renderCell: (group) => <span className="font-medium text-foreground">{group.name}</span>,
  },
  {
    key: 'registrationStatus',
    label: 'Situação do Cadastro',
    locked: true,
    sortValue: (group) => inventoryTypeStatuses
      .filter((status) => group.registrationStatuses.includes(status))
      .map((status) => inventoryTypeStatusLabels[status])
      .join(', '),
    renderCell: (group) => (
      <div className="flex flex-wrap gap-1.5">
        {inventoryTypeStatuses
          .filter((status) => group.registrationStatuses.includes(status))
          .map((status) => <InventoryTypeStatusBadge key={status} status={status} />)}
      </div>
    ),
  },
  {
    key: 'total',
    label: 'Bens',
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
    locked: true,
    numeric: true,
    mobileChipTone: itemStatusMobileChipTones[status],
    sortValue: (group: InventoryGroup) => group.items.filter((item) => item.status === status).length,
    renderCell: (group: InventoryGroup) => <span className="tabular-nums text-foreground">{formatQuantity(
      group.items.filter((item) => item.status === status).length,
    )}</span>,
  })),
];

const resolveVisibleGroupColumns = (saved: string[] | undefined): InventoryGroupColumnKey[] => {
  if (saved === undefined) return [...defaultGroupColumns];
  const available = new Set(inventoryGroupColumns.map((column) => column.key));
  const selected = saved.filter((key): key is InventoryGroupColumnKey => available.has(key as InventoryGroupColumnKey));
  const requiredStatusColumns = statuses.map((status) => `status:${status}` as const);
  return [
    'description',
    'registrationStatus',
    ...requiredStatusColumns,
    ...selected.filter((key) => key !== 'description' && key !== 'registrationStatus' && !requiredStatusColumns.includes(key as `status:${ItemStatus}`)),
  ];
};

export function InventoryPage({
  user,
  preferences,
  savePreferences,
  refreshKey,
  onError,
  openHistory,
  edit,
  toggleInventoryType,
  requestTypeActivation,
  openInventoryTypeHistory,
  selectedInventoryTypeId,
  selectedInventoryTypeName,
  openInventoryType,
  selectedCatalogRecordId,
  selectedCatalogDescription,
  openCatalogItem,
  backToInventory,
}: InventoryPageProps) {
  const activeTypeId = selectedInventoryTypeId ?? selectedCatalogRecordId ?? null;
  const activeTypeName = selectedInventoryTypeName ?? selectedCatalogDescription ?? null;
  const openType = openInventoryType ?? openCatalogItem ?? (() => undefined);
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
  const visibleStatuses = statuses.filter((status) => visibleItemStatusesByRole[user.role].includes(status));
  const visibleTypeStatuses = useMemo(
    () => inventoryTypeStatuses.filter((status) => user.role !== 'reader' || status === 'active'),
    [user.role],
  );
  const requestedRouteStatus = getAppRouteStatus(window.location.hash);
  const initialRouteStatus = requestedRouteStatus
    && visibleTypeStatuses.includes(requestedRouteStatus)
    ? requestedRouteStatus
    : null;
  const [multiFilters, setMultiFilters] = useState<MultiFilters>(() => ({
    ...emptyMultiFilters,
    statuses: initialRouteStatus ? [initialRouteStatus] : [],
  }));
  const [inventoryTypeRecords, setInventoryTypeRecords] = useState<InventoryTypeDto[]>([]);
  const [inventoryTypeRecordsLoading, setInventoryTypeRecordsLoading] = useState(true);
  const [inventoryTypeRecordsError, setInventoryTypeRecordsError] = useState('');
  const [inventoryEbFilter, setInventoryEbFilter] = useState(() => user.unidade?.trim() ?? '');
  const [columnsVisible, setColumnsVisible] = useState(() =>
    resolveVisibleColumns(preferences.tables?.inventory?.visibleColumns),
  );
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [groupColumnsVisible, setGroupColumnsVisible] = useState<InventoryGroupColumnKey[]>(() => [...defaultGroupColumns]);
  const [groupColumnControlTarget, setGroupColumnControlTarget] = useState<HTMLDivElement | null>(null);
  const [detailColumnControlTarget, setDetailColumnControlTarget] = useState<HTMLDivElement | null>(null);
  const [detailFilters, setDetailFilters] = useState<DetailFilters>(() => ({
    ...defaultDetailFilters(user.unidade),
    statuses: [],
  }));
  const [queriedDetailItems, setQueriedDetailItems] = useState<InventoryItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const filterToggleId = 'inventory-filter-options';

  const typeItemStatusCounts = useMemo(() => {
    const counts = new Map<string, { active: number; pending: number }>();
    items.forEach((item) => {
      const typeId = item.inventoryTypeId ?? item.catalogRecordId;
      if (!typeId || (item.status !== 'active' && item.status !== 'pending')) return;
      const current = counts.get(typeId) ?? { active: 0, pending: 0 };
      if (item.status === 'active') current.active += 1;
      else current.pending += 1;
      counts.set(typeId, current);
    });
    return counts;
  }, [items]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setInventoryTypeRecordsLoading(true);
    setInventoryTypeRecordsError('');

    const loadTypeRecords = user.role === 'adm'
      ? Promise.all([
          listAllInventoryTypes('approved', { signal: controller.signal }),
          listAllInventoryTypes('pending', { signal: controller.signal }),
          listRejectedInventoryTypeRequests({ signal: controller.signal }),
          listAllInventoryTypes('inactive', { signal: controller.signal }),
        ]).then(([approved, pending, rejected, inactive]) => [...approved, ...pending, ...rejected, ...inactive])
      : user.role === 'almoxarife'
        ? Promise.all([
            listAllInventoryTypes('approved', { signal: controller.signal }),
            listMyInventoryTypeRequests({ signal: controller.signal }),
            listRejectedInventoryTypeRequests({ signal: controller.signal }),
            listAllInventoryTypes('inactive', { signal: controller.signal }),
          ]).then(([approved, mine, rejected, inactive]) => [...approved, ...mine, ...rejected, ...inactive])
        : listAllInventoryTypes('approved', { signal: controller.signal });

    void loadTypeRecords
      .then((records) => {
        if (active) {
          const uniqueRecords = new Map<string, InventoryTypeDto>();
          records.forEach((record) => uniqueRecords.set(record.id, { ...uniqueRecords.get(record.id), ...record }));
          setInventoryTypeRecords(Array.from(uniqueRecords.values()));
        }
      })
      .catch((failure: unknown) => {
        if (active && !controller.signal.aborted) {
          setInventoryTypeRecords([]);
          setInventoryTypeRecordsError(errorText(failure));
          onError(failure);
        }
      })
      .finally(() => {
        if (active) setInventoryTypeRecordsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [onError, refreshKey, user.id, user.role]);

  useEffect(() => {
    setMultiFilters((current) => ({
      ...current,
      statuses: current.statuses.filter((selected) => visibleTypeStatuses.includes(selected)),
    }));
    setDetailFilters(defaultDetailFilters(user.unidade));
  }, [activeTypeId, user.role, user.unidade, visibleTypeStatuses]);

  useEffect(() => {
    const syncStatusFromRoute = () => {
      const requestedStatus = getAppRouteStatus(window.location.hash);
      const status = requestedStatus && visibleTypeStatuses.includes(requestedStatus)
        ? requestedStatus
        : null;

      setMultiFilters((current) => ({
        ...current,
        statuses: status ? [status] : [],
      }));
    };

    window.addEventListener('hashchange', syncStatusFromRoute);
    window.addEventListener('popstate', syncStatusFromRoute);
    return () => {
      window.removeEventListener('hashchange', syncStatusFromRoute);
      window.removeEventListener('popstate', syncStatusFromRoute);
    };
  }, [user.role, visibleTypeStatuses]);

  const groups = useMemo(() => {
    const grouped = new Map<string, InventoryGroup>();
    const normalizedQuery = normalizeSearchText(filters.q.trim());
    const selectedEb = inventoryEbFilter.trim();
    const filteredItems = items.filter((item) => {
      const typeName = inventoryTypeNameOf(item);
      const matchesCatalog = !normalizedQuery || normalizeSearchText(typeName).includes(normalizedQuery);
      const matchesEb = !selectedEb || item.eb === selectedEb;
      const matchesType = multiFilters.types.length === 0 || multiFilters.types.includes(catalogCategoryFor(item));
      const matchesState = multiFilters.states.length === 0 || (item.state !== null && multiFilters.states.includes(item.state));
      const matchesOperation = multiFilters.operationalStatuses.length === 0
        || (item.operationalStatus !== null && multiFilters.operationalStatuses.includes(item.operationalStatus));
      return matchesCatalog && matchesEb && matchesType && matchesState && matchesOperation;
    });

    filteredItems.forEach((item) => {
      const typeName = inventoryTypeNameOf(item);
      const key = inventoryTypeKey(item.inventoryTypeId ?? item.catalogRecordId, typeName);
      const current = grouped.get(key) ?? {
        inventoryTypeId: key,
        name: typeName || 'Tipo sem nome',
        category: item.catalogCategory ?? null,
        items: [],
        registrationStatuses: [],
        typeRecordStatus: null,
        typeRecord: null,
        activeItemCount: typeItemStatusCounts.get(key)?.active ?? 0,
        pendingItemCount: typeItemStatusCounts.get(key)?.pending ?? 0,
        hasPhysicalItems: false,
      };
      current.items.push(item);
      current.hasPhysicalItems = true;
      grouped.set(key, current);
    });

    inventoryTypeRecords.forEach((record) => {
      const typeName = record.name.trim() || 'Tipo sem nome';
      const status = inventoryTypeStatus(record.approvalStatus);
      const category = record.category?.trim() || 'Sem tipo informado';
      const matchesCatalog = !normalizedQuery || normalizeSearchText(typeName).includes(normalizedQuery);
      const matchesType = multiFilters.types.length === 0 || multiFilters.types.includes(category);
      const matchesStatus = multiFilters.statuses.length === 0 || multiFilters.statuses.includes(status);
      const matchesItemOnlyFilters = multiFilters.states.length === 0 && multiFilters.operationalStatuses.length === 0;
      const key = record.id;
      const hasPhysicalGroup = grouped.has(key);
      if (!matchesCatalog || !matchesType || !matchesStatus || (!matchesItemOnlyFilters && !hasPhysicalGroup)) {
        grouped.delete(key);
        return;
      }

      const current = grouped.get(key) ?? {
        inventoryTypeId: key,
        name: typeName,
        category: record.category,
        items: [],
        registrationStatuses: [],
        typeRecordStatus: null,
        typeRecord: null,
        activeItemCount: typeItemStatusCounts.get(key)?.active ?? 0,
        pendingItemCount: typeItemStatusCounts.get(key)?.pending ?? 0,
        hasPhysicalItems: false,
      };
      current.typeRecordStatus = status;
      current.typeRecord = record;
      current.activeItemCount = typeItemStatusCounts.get(record.id)?.active ?? 0;
      current.pendingItemCount = typeItemStatusCounts.get(record.id)?.pending ?? 0;
      if (!current.registrationStatuses.includes(status)) current.registrationStatuses.push(status);
      grouped.set(key, current);
    });

    return Array.from(grouped.values()).sort((left, right) =>
      left.name.localeCompare(right.name, 'pt-BR', { sensitivity: 'base' }),
    );
  }, [filters.q, inventoryEbFilter, inventoryTypeRecords, items, multiFilters, typeItemStatusCounts]);

  const isDetailView = activeTypeId !== null || activeTypeName !== null;
  useEffect(() => {
    if (isDetailView) return;
    const routeStatus = multiFilters.statuses.length === 1 ? multiFilters.statuses[0] : null;
    updateAppRouteUrl('inventory', true, null, routeStatus);
  }, [isDetailView, multiFilters.statuses]);
  const selectedGroup = useMemo(() => {
    if (!activeTypeId) {
      return groups.find((group) => group.name === activeTypeName) ?? null;
    }

    const selectedItems = items.filter((item) => inventoryTypeKey(item.inventoryTypeId ?? item.catalogRecordId, inventoryTypeNameOf(item)) === activeTypeId);
    const firstItem = selectedItems[0];
    return firstItem
      ? {
          inventoryTypeId: activeTypeId,
          name: inventoryTypeNameOf(firstItem) || 'Tipo sem nome',
          category: firstItem.catalogCategory ?? null,
          items: selectedItems,
        }
      : null;
  }, [groups, items, activeTypeName, activeTypeId]);
  const baseDetailItems = selectedGroup?.items ?? emptyInventoryItems;
  const detailQuery = useMemo<InventoryQueryDto | null>(() => {
    if (!activeTypeId) return null;

    const query: InventoryQueryDto = { inventoryTypeId: activeTypeId };
    const eb = detailFilters.eb.trim();

    if (eb) query.eb = eb;
    if (detailFilters.lastTimeTouchedFrom) query.lastTimeTouchedFrom = detailFilters.lastTimeTouchedFrom;
    if (detailFilters.lastTimeTouchedTo) query.lastTimeTouchedTo = detailFilters.lastTimeTouchedTo;
    return query;
  }, [detailFilters.eb, detailFilters.lastTimeTouchedFrom, detailFilters.lastTimeTouchedTo, activeTypeId]);
  const detailItems = useMemo(() => queriedDetailItems.filter((item) => {
    const operationalStatuses = selectedFilterQueryValues(detailFilters.operationalStatuses);
    const statuses = selectedFilterQueryValues(detailFilters.statuses);
    const states = selectedFilterQueryValues(detailFilters.states);

    if (operationalStatuses.length > 0 && !operationalStatuses.includes(item.operationalStatus ?? '__null__')) return false;
    if (statuses.length > 0 && !statuses.includes(item.status)) return false;
    if (states.length > 0 && !states.includes(item.state ?? '__null__')) return false;
    return true;
  }), [detailFilters, queriedDetailItems]);
  useEffect(() => {
    if (!isDetailView || !detailQuery) {
      setQueriedDetailItems([]);
      setDetailLoading(false);
      setDetailError('');
      return;
    }

    let active = true;
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    setQueriedDetailItems([]);
    listAllInventory(detailQuery, { signal: controller.signal })
      .then((response) => {
        if (active) setQueriedDetailItems(response);
      })
      .catch((failure: unknown) => {
        if (active && !controller.signal.aborted) {
          setQueriedDetailItems([]);
          setDetailError(errorText(failure));
          onError(failure);
        }
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [detailQuery, isDetailView, onError, refreshKey, user.id, user.role]);
  const detailFilterOptions = useMemo(() => ({
    operationalStatuses: makeFilterOptions(baseDetailItems.map((item) => item.operationalStatus), (value) => operationalStatusLabels[value as OperationalStatus]),
    statuses: visibleStatuses.map((status) => ({ value: filterOptionValue(status), label: statusLabels[status] })),
    states: makeFilterOptions(baseDetailItems.map((item) => item.state), (value) => stateLabels[value as ItemState]),
  }), [baseDetailItems, visibleStatuses]);
  const pageError = isDetailView ? detailError : error;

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

  const availableTypes = useMemo(() => Array.from(new Set([
    ...items.map(catalogCategoryFor),
    ...inventoryTypeRecords.map((record) => record.category?.trim() || 'Sem tipo informado'),
  ].filter((value): value is string => Boolean(value?.trim()))))
    .sort((left, right) => left.localeCompare(right, 'pt-BR', { sensitivity: 'base' })), [inventoryTypeRecords, items]);

  const suggestions = useMemo(() => {
    const query = normalizeSearchText(filters.q.trim());
    if (query.length < 3) return [];
    const counts = new Map<string, number>();
    items.forEach((item) => {
      const catalogName = inventoryTypeNameOf(item).trim();
      if (catalogName && normalizeSearchText(catalogName).includes(query)) {
        counts.set(catalogName, (counts.get(catalogName) ?? 0) + 1);
      }
    });
    inventoryTypeRecords.forEach((record) => {
      const catalogName = record.name.trim();
      if (catalogName && normalizeSearchText(catalogName).includes(query) && !counts.has(catalogName)) {
        counts.set(catalogName, 1);
      }
    });
    return Array.from(counts.entries())
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], 'pt-BR'))
      .slice(0, 6);
  }, [filters.q, inventoryTypeRecords, items]);

  const updateMultiFilter = <Key extends keyof MultiFilters>(key: Key, values: string[]) => {
    setMultiFilters((current) => ({ ...current, [key]: values }) as MultiFilters);
  };

  const updateDetailFilter = (key: DetailFilterKey, value: string) => {
    setDetailFilters((current) => ({ ...current, [key]: value }));
  };

  const updateDetailTimeRange = (from: string, to: string) => {
    setDetailFilters((current) => ({
      ...current,
      lastTimeTouchedFrom: from,
      lastTimeTouchedTo: to,
    }));
  };

  const updateDetailMultiFilter = (key: DetailMultiFilterKey, values: string[]) => {
    setDetailFilters((current) => ({ ...current, [key]: values }));
  };

  const hasDetailFilters = Boolean(
    detailFilters.eb || detailFilters.operationalStatuses.length || detailFilters.statuses.length
    || detailFilters.lastTimeTouchedFrom || detailFilters.lastTimeTouchedTo || detailFilters.states.length,
  );
  const detailActiveFilterChips: ActiveFilterChip[] = [
    ...(detailFilters.eb
      ? [{ key: 'eb', label: `EB: ${detailFilters.eb}`, remove: () => updateDetailFilter('eb', '') }]
      : []),
    ...detailFilters.operationalStatuses.map((value) => ({
      key: `operational:${value}`,
      label: `Situação de uso: ${filterOptionLabel(detailFilterOptions.operationalStatuses, value)}`,
      remove: () => updateDetailMultiFilter(
        'operationalStatuses',
        detailFilters.operationalStatuses.filter((selected) => selected !== value),
      ),
    })),
    ...detailFilters.statuses.map((value) => ({
      key: `status:${value}`,
      label: `Situação do bem: ${filterOptionLabel(detailFilterOptions.statuses, value)}`,
      remove: () => updateDetailMultiFilter(
        'statuses',
        detailFilters.statuses.filter((selected) => selected !== value),
      ),
    })),
    ...(detailFilters.lastTimeTouchedFrom && detailFilters.lastTimeTouchedTo
      ? [{
          key: 'lastTimeTouched',
          label: `Última movimentação: ${formatCalendarDate(detailFilters.lastTimeTouchedFrom)} – ${formatCalendarDate(detailFilters.lastTimeTouchedTo)}`,
          remove: () => updateDetailTimeRange('', ''),
        }]
      : []),
    ...detailFilters.states.map((value) => ({
      key: `state:${value}`,
      label: `Condição: ${filterOptionLabel(detailFilterOptions.states, value)}`,
      remove: () => updateDetailMultiFilter(
        'states',
        detailFilters.states.filter((selected) => selected !== value),
      ),
    })),
  ];

  const change = (key: keyof typeof filters, value: string) => changeFilter(key, value);

  const clearAllFilters = () => {
    clearFilters();
    setInventoryEbFilter('');
    setMultiFilters(emptyMultiFilters);
  };

  const activeFilterGroups = [
    Boolean(inventoryEbFilter.trim()),
    multiFilters.types.length > 0,
    multiFilters.statuses.length > 0,
    multiFilters.states.length > 0,
    multiFilters.operationalStatuses.length > 0,
  ].filter(Boolean).length;
  const hasAnyFilters = hasFilters || activeFilterGroups > 0;
  const activeFilterChips: ActiveFilterChip[] = [
    ...(filters.q.trim()
      ? [{ key: 'query', label: `Busca: ${filters.q.trim()}`, remove: () => change('q', '') }]
      : []),
    ...(inventoryEbFilter.trim()
      ? [{ key: 'eb', label: `EB: ${inventoryEbFilter.trim()}`, remove: () => setInventoryEbFilter('') }]
      : []),
    ...multiFilters.types.map((value) => ({
      key: `type:${value}`,
      label: `Categoria: ${value}`,
      remove: () => updateMultiFilter('types', multiFilters.types.filter((selected) => selected !== value)),
    })),
    ...multiFilters.statuses.map((value) => ({
      key: `status:${value}`,
      label: `Situação do cadastro: ${inventoryTypeStatusLabels[value]}`,
      remove: () => updateMultiFilter('statuses', multiFilters.statuses.filter((selected) => selected !== value)),
    })),
    ...multiFilters.states.map((value) => ({
      key: `state:${value}`,
      label: `Condição: ${stateLabels[value]}`,
      remove: () => updateMultiFilter('states', multiFilters.states.filter((selected) => selected !== value)),
    })),
    ...multiFilters.operationalStatuses.map((value) => ({
      key: `operational:${value}`,
      label: `Situação de uso: ${operationalStatusLabels[value]}`,
      remove: () => updateMultiFilter(
        'operationalStatuses',
        multiFilters.operationalStatuses.filter((selected) => selected !== value),
      ),
    })),
  ];

  const openGroup = (group: InventoryGroup) => openType(group.inventoryTypeId, group.name);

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
      key: 'catalogCategory',
      label: 'Categoria',
      align: 'start',
      sortValue: (item) => item.catalogCategory ?? '',
      renderCell: (item) => dash(item.catalogCategory),
    },
    { key: 'uuid', label: 'Código interno', sortValue: (item) => item.uuid, renderCell: (item) => <span className="font-mono text-[11px]">{item.uuid}</span> },
    { key: 'sgb', label: 'SGB', sortValue: (item) => item.sgb, renderCell: (item) => dash(item.sgb) },
    { key: 'eb', label: 'EB', sortValue: (item) => item.eb, renderCell: (item) => dash(item.eb) },
    { key: 'internalLocation', label: 'Local', align: 'start', sortValue: (item) => item.place, renderCell: (item) => dash(item.place) },
    { key: 'state', label: 'Condição', sortValue: (item) => item.state, renderCell: (item) => <NullableState state={item.state} /> },
    { key: 'operationalStatus', label: 'Situação de uso', sortValue: (item) => item.operationalStatus, mobileChipTone: 'success', renderCell: (item) => <NullableOperational status={item.operationalStatus} /> },
    { key: 'valor', label: 'Valor estimado', numeric: true, sortValue: (item) => item.valor, renderCell: (item) => item.valor === null ? '—' : formatCurrency(item.valor) },
    { key: 'status', label: 'Situação do bem', sortValue: (item) => item.status, mobileChipTone: 'neutral', renderCell: (item) => <StatusBadge status={item.status} /> },
    { key: 'lastTimeTouched', label: 'Última movimentação', sortValue: (item) => item.lastTimeTouched, renderCell: (item) => formatDate(item.lastTimeTouched) },
  ], []);

  const getItemActions = (item: InventoryItem): TableAction[] => [
    { key: 'history', label: 'Ver histórico', icon: 'history', onSelect: () => openHistory(item) },
    ...(canEditItem(user.role) && item.status !== 'written_off'
      && !(user.role === 'adm' && item.status === 'pending')
      ? [{ key: 'edit', label: 'Editar bem', icon: 'edit' as const, onSelect: () => edit(item) }]
      : []),
  ];

  const layoutSnapshot = useMemo<InventoryLayoutSnapshot>(() => ({
    groupColumns: [...groupColumnsVisible],
    filters: {
      q: filters.q,
      eb: inventoryEbFilter,
      types: [...multiFilters.types],
      statuses: [...multiFilters.statuses],
      states: [...multiFilters.states],
      operationalStatuses: [...multiFilters.operationalStatuses],
    },
    detailColumns: [...columnsVisible],
  }), [columnsVisible, filters, groupColumnsVisible, inventoryEbFilter, multiFilters]);

  const isDefaultFilterState = !filters.q
    && !filters.status
    && !filters.operationalStatus
    && inventoryEbFilter === (user.unidade?.trim() ?? '')
    && multiFilters.types.length === 0
    && multiFilters.statuses.length === 0
    && multiFilters.states.length === 0
    && multiFilters.operationalStatuses.length === 0;

  const applyLayout = useCallback((snapshot: InventoryLayoutSnapshot) => {
    changeFilter('q', snapshot.filters.q);
    changeFilter('status', '');
    changeFilter('operationalStatus', '');
    setInventoryEbFilter(snapshot.filters.eb);
    setMultiFilters({
      types: [...snapshot.filters.types],
      statuses: [...snapshot.filters.statuses],
      states: [...snapshot.filters.states],
      operationalStatuses: [...snapshot.filters.operationalStatuses],
    });
    setColumnsVisible(resolveVisibleColumns(snapshot.detailColumns));
    setGroupColumnsVisible(resolveVisibleGroupColumns(snapshot.groupColumns));
    if (activeTypeId !== null || activeTypeName !== null) backToInventory();
  }, [activeTypeId, activeTypeName, backToInventory, changeFilter]);

  const applyDefaultDetailView = () => {
    if (activeTypeId) {
      updateAppRouteUrl('details', true, {
        inventoryTypeId: activeTypeId,
        description: activeTypeName ?? '',
      }, null);
    }
    clearFilters();
    setInventoryEbFilter(user.unidade?.trim() ?? '');
    setMultiFilters(emptyMultiFilters);
    setDetailFilters(defaultDetailFilters(user.unidade));
    setColumnsVisible([...defaultColumns]);
  };

  const clearButton = hasAnyFilters ? (
    <Button variant="ghost" onClick={clearAllFilters} className="min-h-9 px-3 text-sm">
      Limpar
    </Button>
  ) : null;

  return (
    <>
      <section className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 hidden text-xs font-bold uppercase tracking-[0.18em] text-primary sm:block">Inventário</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Inventário de bens</h1>
          {isDetailView ? (
            <p className="mt-2 hidden max-w-2xl text-sm text-slate-500 sm:block">
              Bens do tipo{' '}
              <span className="font-semibold text-primary">
                {activeTypeName || selectedGroup?.name || 'tipo selecionado'}
              </span>.
            </p>
          ) : (
            <p className="mt-2 hidden max-w-2xl text-sm text-slate-500 sm:block">
              Consulte os bens por tipo e abra um grupo para ver os detalhes de cada bem.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <InventoryViewTemplates
            userId={user.id}
            snapshot={layoutSnapshot}
            onApply={applyLayout}
            onApplyDefault={isDetailView ? applyDefaultDetailView : undefined}
            autoApplyDefault={!isDetailView && isDefaultFilterState}
          />
        </div>
      </section>

      {!isDetailView && (
        <section aria-label="Filtros do inventário">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[16rem] flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="inventory-q"
                aria-label="Buscar tipo de bem"
                list="inventory-catalog-suggestions"
                maxLength={200}
                value={filters.q}
                onChange={(event) => change('q', event.target.value)}
                placeholder="Buscar por tipo de bem..."
                className={`${getControlHeightClass(ControlHeight.Medium)} w-full rounded-md border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-700 outline-none placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-[var(--color-focus)]`}
              />
              <datalist id="inventory-catalog-suggestions">
                {suggestions.map(([catalogName, count]) => (
                  <option key={catalogName} value={catalogName} label={`${count} ${count === 1 ? 'bem' : 'bens'}`} />
                ))}
              </datalist>
            </div>
            <ProfileUnitSelect
              id="inventory-eb-filter"
              label=""
              value={inventoryEbFilter}
              disabled={false}
              required={false}
              placeholder="Buscar por EB..."
              className="relative min-w-[16rem] flex-1"
              showSearchIcon
              onChange={setInventoryEbFilter}
              onSelectionPendingChange={() => undefined}
              onApiError={onError}
            />
            <button
              type="button"
              aria-label={filtersExpanded ? 'Ocultar filtros' : 'Mostrar filtros'}
              aria-expanded={filtersExpanded}
              aria-controls={filterToggleId}
              onClick={() => setFiltersExpanded((current) => !current)}
              className={`inline-flex ${getControlHeightClass(ControlHeight.Medium)} items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:bg-slate-50 sm:hidden`}
            >
              <Icon name="filter" className="h-4 w-4" />
              Filtros{activeFilterGroups > 0 ? ` · ${activeFilterGroups}` : ''}
            </button>
            <div id={filterToggleId} className={`${filtersExpanded ? 'flex' : 'hidden'} flex-wrap items-center gap-2 sm:flex`}>
              <div ref={setGroupColumnControlTarget} className="shrink-0" />
              <FilterDropdown
                id="inventory-type-filter"
                label="Categoria"
                options={availableTypes.map((value) => ({ value, label: value }))}
                selectedValues={multiFilters.types}
                onChange={(values) => updateMultiFilter('types', values)}
              />
              <FilterDropdown
                id="inventory-status-filter"
                label="Situação do cadastro"
                options={visibleTypeStatuses.map((value) => ({ value, label: inventoryTypeStatusLabels[value] }))}
                selectedValues={multiFilters.statuses}
                onChange={(values) => updateMultiFilter('statuses', values)}
              />
              <FilterDropdown
                id="inventory-state-filter"
                label="Condição"
                options={states.map((value) => ({ value, label: stateLabels[value] }))}
                selectedValues={multiFilters.states}
                onChange={(values) => updateMultiFilter('states', values)}
              />
              <FilterDropdown
                id="inventory-operational-filter"
                label="Situação de uso"
                options={operationalStatuses.map((value) => ({ value, label: operationalStatusLabels[value] }))}
                selectedValues={multiFilters.operationalStatuses}
                onChange={(values) => updateMultiFilter('operationalStatuses', values)}
              />
            </div>
          </div>
          <div className="mt-3 min-h-11">
            {hasAnyFilters && (
              <div role="group" aria-label="Filtros ativos e ações" className="flex min-h-11 flex-wrap items-center gap-2">
                {clearButton}
                {activeFilterChips.length > 0 && (
                  <ul aria-label="Filtros ativos" className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    {activeFilterChips.map((filter) => (
                      <li key={filter.key} className="min-w-0 max-w-full">
                        <Badge variant="info" title={filter.label} className="max-w-full gap-1.5 pr-1">
                          <span className="truncate">{filter.label}</span>
                          <button
                            type="button"
                            aria-label={`Remover filtro ${filter.label}`}
                            onClick={filter.remove}
                            className="ml-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-current hover:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
                          >
                            <Icon name="close" className="h-3.5 w-3.5" />
                          </button>
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {pageError && <p role="alert" className="mb-4 text-sm text-rose-700">{pageError}</p>}

      <section aria-label={isDetailView ? 'Bens do tipo selecionado' : 'Bens cadastrados'} className="mt-3 min-w-0">
        {isDetailView && (
          <>
          <div className="flex flex-wrap items-end gap-2">
            <ProfileUnitSelect
              id="inventory-details-eb"
              label=""
              value={detailFilters.eb}
              disabled={false}
              required={false}
              placeholder="Buscar por EB..."
              className="relative min-w-[16rem] flex-1"
              showSearchIcon
              onChange={(value) => updateDetailFilter('eb', value)}
              onSelectionPendingChange={() => undefined}
              onApiError={onError}
            />
            <FilterDropdown
              id="inventory-details-operational-filter"
              label="Situação de uso"
              options={detailFilterOptions.operationalStatuses}
              selectedValues={detailFilters.operationalStatuses}
              onChange={(values) => updateDetailMultiFilter('operationalStatuses', values)}
            />
            <FilterDropdown
              id="inventory-details-status-filter"
              label="Situação do bem"
              options={detailFilterOptions.statuses}
              selectedValues={detailFilters.statuses}
              onChange={(values) => updateDetailMultiFilter('statuses', values)}
            />
            <FilterDropdown
              id="inventory-details-state-filter"
              label="Condição"
              options={detailFilterOptions.states}
              selectedValues={detailFilters.states}
              onChange={(values) => updateDetailMultiFilter('states', values)}
            />
            <DateRangeFilter
              id="inventory-details-last-movement-filter"
              label="Última movimentação"
              from={detailFilters.lastTimeTouchedFrom}
              to={detailFilters.lastTimeTouchedTo}
              onChange={updateDetailTimeRange}
            />
            <div className="ml-auto flex items-center gap-2">
              <div ref={setDetailColumnControlTarget} className="relative" />
            </div>
          </div>
          <div className="mt-3 min-h-11">
            {hasDetailFilters && (
              <div role="group" aria-label="Filtros ativos e ações" className="flex min-h-11 flex-wrap items-center gap-2">
                <Button variant="ghost" onClick={() => setDetailFilters(emptyDetailFilters)} className="min-h-9 px-3 text-sm">
                  Limpar
                </Button>
                {detailActiveFilterChips.length > 0 && (
                  <ul aria-label="Filtros ativos" className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    {detailActiveFilterChips.map((filter) => (
                      <li key={filter.key} className="min-w-0 max-w-full">
                        <Badge variant="info" title={filter.label} className="max-w-full gap-1.5 pr-1">
                          <span className="truncate">{filter.label}</span>
                          <button
                            type="button"
                            aria-label={`Remover filtro ${filter.label}`}
                            onClick={filter.remove}
                            className="ml-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-current hover:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
                          >
                            <Icon name="close" className="h-3.5 w-3.5" />
                          </button>
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          </>
        )}

        {!isDetailView ? (
          <DynamicDataTable<InventoryGroup, InventoryGroupColumnKey>
            ariaLabel="Bens por tipo"
            rows={groups}
            columns={inventoryGroupColumns}
            mobileCardLayout="summary-chips"
            visibleColumnKeys={groupColumnsVisible}
            defaultColumnKeys={defaultGroupColumns}
            onVisibleColumnKeysChange={setGroupColumnsVisible}
            columnControlTarget={groupColumnControlTarget}
            getRowKey={(group) => group.inventoryTypeId}
            getRowLabel={(group) => `Ver bens do tipo ${group.name}`}
            getActionMenuLabel={user.role !== 'reader' ? (group) => `Ações para o tipo ${group.name}` : undefined}
            getActions={user.role !== 'reader' ? (group) => [
              ...(group.hasPhysicalItems ? [{ key: 'open', label: 'Ver bens', icon: 'eye' as const, onSelect: () => openGroup(group) }] : []),
              ...(group.typeRecord && openInventoryTypeHistory ? [{
                key: 'history', label: 'Ver histórico', icon: 'clock' as const,
                onSelect: () => openInventoryTypeHistory(group.typeRecord!),
              }] : []),
              ...(user.role === 'adm' && toggleInventoryType && group.typeRecordStatus === 'active' ? [{
                key: 'deactivate', label: 'Inativar tipo', icon: 'close' as const, tone: 'danger' as const,
                disabled: loading || Boolean(error) || group.activeItemCount > 0 || group.pendingItemCount > 0,
                description: loading
                  ? 'Carregando bens para validar a inativação.'
                  : error
                    ? 'Não foi possível confirmar os bens. Atualize o inventário.'
                    : group.activeItemCount > 0 || group.pendingItemCount > 0
                      ? blockingItemsDescription(group.activeItemCount, group.pendingItemCount)
                      : undefined,
                onSelect: () => toggleInventoryType(group.inventoryTypeId, false),
              }] : []),
              ...(user.role === 'adm' && requestTypeActivation && group.typeRecordStatus === 'inactive' && group.typeRecord ? [{
                key: 'activate', label: 'Reativar tipo', icon: 'check' as const, tone: 'success' as const,
                onSelect: () => requestTypeActivation(group.typeRecord!, 'reactivate'),
              }] : []),
            ] : undefined}
            isRowClickable={(group) => group.hasPhysicalItems}
            onRowClick={openGroup}
            emptyState={loading
              ? <p className="p-8 text-center text-sm text-slate-500">Carregando inventário…</p>
              : inventoryTypeRecordsLoading
                ? <p className="p-8 text-center text-sm text-slate-500">Carregando tipos de bem…</p>
                : inventoryTypeRecordsError
                  ? <p role="alert" className="p-8 text-center text-sm text-rose-700">{inventoryTypeRecordsError}</p>
                  : <p className="p-8 text-center text-sm text-slate-500">Nenhum item encontrado. Tente mudar a busca ou os filtros.</p>}
          />
        ) : (
          <DynamicDataTable<InventoryItem, ColumnKey>
            ariaLabel="Bens do tipo selecionado"
            rows={detailItems}
            columns={detailTableColumns}
            visibleColumnKeys={columnsVisible}
            defaultColumnKeys={defaultColumns}
            onVisibleColumnKeysChange={setColumnsVisible}
            getRowKey={(item) => item.uuid}
            getRowLabel={(item) => `${inventoryTypeNameOf(item)}${item.description ? ` · ${item.description}` : ''} · ${dash(item.nrPatrimonio)}`}
            getActionMenuLabel={(item) => `Ações para ${inventoryTypeNameOf(item)} · ${dash(item.nrPatrimonio)}`}
            getActions={getItemActions}
            pagination
            mobileCardLayout="detail-grid"
            columnControlTarget={isDetailView ? detailColumnControlTarget : undefined}
            emptyState={(isDetailView ? detailLoading : loading)
              ? <p className="p-8 text-center text-sm text-slate-500">Carregando inventário…</p>
              : <p className="p-8 text-center text-sm text-slate-500">{hasDetailFilters
                ? 'Nenhum bem corresponde aos filtros selecionados.'
                : 'Nenhum bem encontrado para este tipo.'}</p>}
          />
        )}
      </section>

      <div className="sr-only" aria-live="polite">
        {isDetailView
          ? `${detailItems.length} bens`
          : `${groups.length} tipos de bem`}
      </div>

    </>
  );
}
