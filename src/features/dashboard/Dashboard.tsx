import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import { ProfileUnitSelect } from '../profile/ProfileUnitSelect';
import { StatusBadge } from '../inventory/InventoryStatusBadges';
import { AppIconButton } from '../shared/AppIconButton';
import { Badge, Button } from '../../library';
import { formatQuantity, getTypeIcon } from '../../utils/inventory';
import { inventoryTypeNameOf } from '../../services/api/dto';
import { dash } from '../shared/display';
import { useDashboardInventory } from './useDashboardInventory';
import {
  listMyInventoryWriteOffRequests,
  listPendingInventoryItemRequests,
  listPendingInventoryWriteOffRequests,
} from '../../services/api';
import type { InventoryItemDto as InventoryItem, InventoryWriteOffRequestDto } from '../../services/api/dto';
import { dashboardCardDefinitions, maximumDashboardEbFilters } from './dashboard.constants';
import { createDefaultDashboardSnapshot } from './dashboard.utils';
import { DashboardViewTemplates } from './DashboardViewTemplates';
import { DashboardCardPicker } from './DashboardCardPicker';
import type { DashboardPreferencesDto } from '../../services/api/dto';
import type { DashboardProps, DashboardViewSnapshotDto } from './dashboard.types';

const noOp = () => undefined;

const cardLayouts = {
  'active-items': 'sm:col-span-1 xl:col-span-2',
  'pending-type-count': 'sm:col-span-1 xl:col-span-2',
  'pending-types': 'sm:col-span-2 xl:col-span-2',
  'items-by-type': 'sm:col-span-2 xl:col-span-2',
  'recent-items': 'sm:col-span-2 xl:col-span-4',
} as const;

export function Dashboard({
  user,
  items: suppliedItems,
  loading: suppliedLoading,
  refreshKey = 0,
  onApiError = noOp,
  preferences,
  savePreferences,
  pendingTypes = [],
  openHistory,
  approveType,
  rejectType,
  approveItem,
  rejectItem,
  approveWriteOff,
  rejectWriteOff,
}: DashboardProps) {
  const isInventoryManager = user.role === 'almoxarife';
  const ebSelectionPending = useRef(false);
  const [ebControlRevision, setEbControlRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(() => createDefaultDashboardSnapshot(
    user.unidade,
    preferences?.dashboard,
  ));
  const isUsingSuppliedItems = suppliedItems !== undefined;
  const inventory = useDashboardInventory({
    active: !isUsingSuppliedItems,
    userId: user.id,
    userRole: user.role,
    ebs: snapshot.filters.ebs,
    refreshKey,
    onApiError,
  });
  const items = useMemo(
    () => suppliedItems ?? (inventory.role === user.role ? inventory.items : []),
    [inventory.items, inventory.role, suppliedItems, user.role],
  );
  const loading = isUsingSuppliedItems
    ? Boolean(suppliedLoading)
    : inventory.loading || inventory.role !== user.role;
  const visibleCards = snapshot.cards.filter((cardId) => dashboardCardDefinitions.some((card) => card.id === cardId));
  const activeItems = useMemo(() => items.filter((item) => item.status === 'active'), [items]);
  const categories = useMemo(() => Object.entries(
    items.reduce<Record<string, number>>((result, item) => {
      const typeName = inventoryTypeNameOf(item);
      result[typeName] = (result[typeName] ?? 0) + 1;
      return result;
    }, {}),
  ).sort((left, right) => right[1] - left[1]).slice(0, 5), [items]);
  const maxCategory = categories[0]?.[1] ?? 1;
  const [pendingItems, setPendingItems] = useState<InventoryItem[]>([]);
  const [writeOffRequests, setWriteOffRequests] = useState<InventoryWriteOffRequestDto[]>([]);
  const recent = useMemo(() => [...items]
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
    .slice(0, 5), [items]);
  const ebSummary = snapshot.filters.ebs.length === 1
    ? `na EB ${snapshot.filters.ebs[0]}`
    : snapshot.filters.ebs.length > 1
      ? `nas ${snapshot.filters.ebs.length} EBs selecionadas`
      : 'em todas as EBs';
  const noItemsMessage = snapshot.filters.ebs.length > 0
    ? 'Nenhum bem encontrado nas EBs selecionadas.'
    : 'Nenhum bem encontrado.';

  useEffect(() => {
    if (user.role === 'reader') {
      setPendingItems([]);
      setWriteOffRequests([]);
      return undefined;
    }
    let active = true;
    const controller = new AbortController();
    const loadWriteOffRequests = user.role === 'adm'
      ? listPendingInventoryWriteOffRequests({ signal: controller.signal })
      : listMyInventoryWriteOffRequests({ signal: controller.signal });
    void Promise.all([
      listPendingInventoryItemRequests({ signal: controller.signal }),
      loadWriteOffRequests,
    ])
      .then(([items, requests]) => {
        if (active) {
          setPendingItems(items);
          setWriteOffRequests(requests);
        }
      })
      .catch((failure: unknown) => {
        if (active && !(failure instanceof DOMException && failure.name === 'AbortError')) {
          setPendingItems([]);
          setWriteOffRequests([]);
          onApiError(failure);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [onApiError, refreshKey, user.id, user.role]);

  const addEb = (value: string) => {
    if (ebSelectionPending.current) return;
    const eb = value.trim();
    if (!eb) return;
    setSnapshot((current) => current.filters.ebs.length >= maximumDashboardEbFilters
      || current.filters.ebs.some((selected) => selected.toLocaleLowerCase('pt-BR') === eb.toLocaleLowerCase('pt-BR'))
      ? current
      : { ...current, filters: { ebs: [...current.filters.ebs, eb] } });
  };

  const applySnapshot = (nextSnapshot: DashboardViewSnapshotDto) => {
    ebSelectionPending.current = false;
    setSnapshot(nextSnapshot);
    setEbControlRevision((revision) => revision + 1);
  };

  const setEbSelectionPending = (pending: boolean) => {
    ebSelectionPending.current = pending;
  };

  const applyDefault = () => {
    applySnapshot(createDefaultDashboardSnapshot(user.unidade));
  };

  const clearEb = () => {
    applySnapshot({ ...snapshot, filters: { ebs: [] } });
  };

  const removeEb = (eb: string) => {
    applySnapshot({
      ...snapshot,
      filters: { ebs: snapshot.filters.ebs.filter((selected) => selected !== eb) },
    });
  };

  const updateCards = (cards: DashboardViewSnapshotDto['cards']) => {
    applySnapshot({ ...snapshot, cards });
  };

  const saveDashboard = async (dashboard: DashboardPreferencesDto) => {
    if (!savePreferences) return;
    await savePreferences({ dashboard });
  };

  const statCard = (cardId: 'active-items' | 'pending-type-count', label: string, value: string, helper: string, icon: 'clock' | 'shield') => (
    <article className={`min-w-0 rounded border border-slate-200 bg-white p-5 shadow-sm ${cardLayouts[cardId]}`}>
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{value}</p>
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[var(--color-hover)] text-primary">
          <Icon name={icon} className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-4 break-words text-xs text-slate-500">{helper}</p>
    </article>
  );

  const renderCard = (cardId: (typeof visibleCards)[number]) => {
    if (cardId === 'active-items') {
      return statCard(
        'active-items',
        'Bens ativos',
        formatQuantity(activeItems.length),
        `Bens aprovados ${ebSummary}.`,
        'shield',
      );
    }

    if (cardId === 'pending-type-count') {
      return statCard(
        'pending-type-count',
        isInventoryManager ? 'Pendências em análise' : 'Pendências aguardando aprovação',
        formatQuantity(pendingTypes.length + pendingItems.length + writeOffRequests.filter((request) => request.status === 'pending').length),
        isInventoryManager
          ? 'Tipos, bens concretos e baixas que aguardam análise.'
          : 'Tipos, bens concretos e baixas que precisam de revisão.',
        'clock',
      );
    }

    if (cardId === 'pending-types') {
      return (
        <article className={`min-w-0 rounded border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${cardLayouts[cardId]}`}>
          <div>
            <h2 className="break-words text-lg font-semibold text-slate-950">
                {isInventoryManager ? 'Solicitações e bens aguardando análise' : 'Aprovações pendentes'}
            </h2>
            <p className="mt-1 break-words text-sm text-slate-500">
              {isInventoryManager
                ? 'Acompanhe seus tipos e pedidos de baixa, além dos bens concretos que aguardam aprovação.'
                : 'Revise tipos, novos bens concretos e pedidos de baixa.'}
            </p>
          </div>
          <div className="mt-5 divide-y divide-slate-100">
            {pendingTypes.slice(0, 5).map((type) => (
              <div key={type.id} className="flex min-w-0 items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold text-slate-800">{type.name}</p>
                  <p className="mt-1 break-words text-xs text-slate-500">
                    {[type.category, type.subcategory, type.standardizedCode].filter(Boolean).join(' · ') || 'Sem classificação adicional'}
                  </p>
                </div>
                {user.role === 'adm' && approveType && rejectType && (
                  <div className="flex shrink-0 items-center gap-1">
                    <AppIconButton label="Aprovar tipo" onClick={() => approveType(type)} className="text-emerald-600">
                      <Icon name="check" className="h-4 w-4" />
                    </AppIconButton>
                    <AppIconButton label="Rejeitar tipo" onClick={() => rejectType(type)} className="text-rose-600">
                      <Icon name="close" className="h-4 w-4" />
                    </AppIconButton>
                  </div>
                )}
              </div>
            ))}
            {pendingItems.slice(0, 5).map((item) => (
              <div key={item.uuid} className="flex min-w-0 items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold text-slate-800">{inventoryTypeNameOf(item)} · {item.nrPatrimonio}</p>
                  <p className="mt-1 break-words text-xs text-slate-500">Novo bem concreto pendente de aprovação</p>
                </div>
                {user.role === 'adm' && approveItem && rejectItem && (
                  <div className="flex shrink-0 items-center gap-1">
                    <AppIconButton label="Aprovar bem" onClick={() => approveItem(item)} className="text-emerald-600">
                      <Icon name="check" className="h-4 w-4" />
                    </AppIconButton>
                    <AppIconButton label="Rejeitar bem" onClick={() => rejectItem(item)} className="text-rose-600">
                      <Icon name="close" className="h-4 w-4" />
                    </AppIconButton>
                  </div>
                )}
              </div>
            ))}
            {writeOffRequests.map((request) => (
              <div key={request.id} className="flex min-w-0 items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-semibold text-slate-800">Baixa · {request.inventoryTypeName} · {request.patrimonyNumber}</p>
                  <p className="mt-1 break-words text-xs text-slate-500">{request.requestNote}</p>
                  {request.status === 'rejected' && request.reviewNote && (
                    <p className="mt-1 break-words text-xs text-rose-700">Motivo da rejeição: {request.reviewNote}</p>
                  )}
                  {user.role === 'almoxarife' && <Badge variant={request.status === 'rejected' ? 'danger' : request.status === 'approved' ? 'success' : 'warning'}>{request.status === 'approved' ? 'Aprovada' : request.status === 'rejected' ? 'Rejeitada' : 'Pendente'}</Badge>}
                </div>
                {user.role === 'adm' && request.status === 'pending' && approveWriteOff && rejectWriteOff && (
                  <div className="flex shrink-0 items-center gap-1">
                    <AppIconButton label="Aprovar baixa" onClick={() => approveWriteOff(request)} className="text-emerald-600">
                      <Icon name="check" className="h-4 w-4" />
                    </AppIconButton>
                    <AppIconButton label="Rejeitar baixa" onClick={() => rejectWriteOff(request)} className="text-rose-600">
                      <Icon name="close" className="h-4 w-4" />
                    </AppIconButton>
                  </div>
                )}
              </div>
            ))}
            {pendingTypes.length === 0 && pendingItems.length === 0 && writeOffRequests.length === 0 && (
              <p className="py-5 text-sm text-slate-500">
                {isInventoryManager
                  ? 'Você não tem solicitações para acompanhar.'
                  : 'Nenhuma aprovação pendente.'}
              </p>
            )}
          </div>
        </article>
      );
    }

    if (cardId === 'items-by-type') {
      return (
        <article className={`min-w-0 rounded border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${cardLayouts[cardId]}`}>
          <h2 className="text-lg font-semibold text-slate-950">Bens por tipo</h2>
          <p className="mt-1 text-sm text-slate-500">
            Quantidade de bens${snapshot.filters.ebs.length ? ` ${ebSummary}` : ''} em cada tipo.
          </p>
          {categories.length > 0 ? (
            <div className="mt-6 space-y-5">
              {categories.map(([name, count]) => (
                <div key={name} className="min-w-0">
                  <div className="mb-2 flex min-w-0 items-start justify-between gap-3 text-sm">
                    <span className="min-w-0 flex-1 break-words text-slate-700">{name}</span>
                    <b className="shrink-0 tabular-nums">{count}</b>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(8, count / maxCategory * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-5 text-sm text-slate-500">{noItemsMessage}</p>
          )}
        </article>
      );
    }

    return (
      <article className={`min-w-0 rounded border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${cardLayouts['recent-items']}`}>
        <h2 className="break-words text-lg font-semibold text-slate-950">Bens atualizados recentemente</h2>
        <p className="mt-1 text-sm text-slate-500">
          Os cinco bens com alterações mais recentes{snapshot.filters.ebs.length ? ` ${ebSummary}` : ''}.
        </p>
        {recent.length > 0 ? (
          <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {recent.map((item) => (
              <button
                key={item.uuid}
                type="button"
                onClick={() => openHistory(item)}
                className="min-w-0 rounded border border-slate-100 bg-slate-50 p-4 text-left hover:border-primary"
              >
                <div className="flex min-w-0 justify-between gap-2">
                  <span className="font-bold text-slate-500">{getTypeIcon(inventoryTypeNameOf(item))}</span>
                  <StatusBadge status={item.status} />
                </div>
                <p className="mt-3 line-clamp-2 break-words text-sm font-semibold">
                  {inventoryTypeNameOf(item)}
                </p>
                <p className="mt-2 break-words text-xs text-slate-500">
                  {[item.description, dash(item.nrPatrimonio)].filter(Boolean).join(' · ')}
                </p>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-slate-500">{noItemsMessage}</p>
        )}
      </article>
    );
  };

  return (
    <>
      <section className="mb-3 min-w-0">
        <div className="flex min-w-0 flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">Olá, {user.name.split(' ')[0]}</p>
            <h1 className="break-words text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Resumo do inventário</h1>
            <p className="mt-3 max-w-2xl text-sm text-slate-500">
              Acompanhe os bens cadastrados, as aprovações pendentes e a situação de uso.
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end md:w-[min(100%,42rem)] md:shrink-0">
            <ProfileUnitSelect
              key={`${JSON.stringify(snapshot.filters.ebs)}:${ebControlRevision}`}
              id="dashboard-eb-filter"
              label=""
              value=""
              disabled={snapshot.filters.ebs.length >= maximumDashboardEbFilters}
              required={false}
              placeholder={snapshot.filters.ebs.length >= maximumDashboardEbFilters ? 'Limite de EBs atingido' : 'Buscar por EB...'}
              className="relative min-w-0 flex-1"
              showSearchIcon
              onChange={addEb}
              onSelectionPendingChange={setEbSelectionPending}
              onApiError={onApiError}
            />
            <div className="flex shrink-0 items-center gap-2">
              <DashboardCardPicker
                cards={dashboardCardDefinitions}
                selectedCards={snapshot.cards}
                onChange={updateCards}
              />
              <DashboardViewTemplates
                preferences={preferences?.dashboard}
                snapshot={snapshot}
                cards={dashboardCardDefinitions}
                onApply={applySnapshot}
                onApplyDefault={applyDefault}
                onSave={saveDashboard}
              />
            </div>
          </div>
        </div>
        <div className="mt-3 min-h-11">
          {snapshot.filters.ebs.length > 0 && (
            <div role="group" aria-label="Filtros ativos e ações" className="flex min-h-11 flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={clearEb} className="min-h-9 px-3 text-sm">
                Limpar
              </Button>
              <ul aria-label="EBs selecionadas" className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {snapshot.filters.ebs.map((eb) => (
                  <li key={eb} className="min-w-0 max-w-full">
                    <Badge variant="info" title={`EB: ${eb}`} className="max-w-full gap-1.5 pr-1">
                      <span className="truncate">EB: {eb}</span>
                      <button
                        type="button"
                        aria-label={`Remover filtro EB ${eb}`}
                        onClick={() => removeEb(eb)}
                        className="ml-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-current hover:bg-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current"
                      >
                        <Icon name="close" className="h-3.5 w-3.5" />
                      </button>
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <div className="rounded border border-slate-200 bg-white p-8 text-sm text-slate-500">
          Carregando resumo…
        </div>
      ) : visibleCards.length > 0 ? (
        <section aria-label="Cards do resumo do inventário" className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {visibleCards.map((cardId) => <div key={cardId} className="contents">{renderCard(cardId)}</div>)}
        </section>
      ) : (
        <section className="rounded border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">Nenhum card está visível.</p>
          <p className="mt-1 text-sm text-slate-500">Abra Visualizações para adicionar cards ao seu resumo.</p>
        </section>
      )}
    </>
  );
}
