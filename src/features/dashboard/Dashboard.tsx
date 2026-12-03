import { Icon } from '../../components/Icon';
import { formatQuantity, getTypeIcon } from '../../utils/inventory';
import type { DashboardProps } from './dashboard.types';
import { StatusBadge } from '../inventory/InventoryStatusBadges';
import { AppIconButton } from '../shared/AppIconButton';
import { dash } from '../shared/display';
import { inventoryTypeNameOf } from '../../services/api/dto';

export function Dashboard({
  user,
  items,
  loading,
  pendingTypes = [],
  openHistory,
  approveType,
  rejectType,
}: DashboardProps) {
  const isInventoryManager = user.role === 'almoxarife';
  const active = items.filter((item) => item.status === 'active');
  const categories = Object.entries(
    items.reduce<Record<string, number>>((result, item) => {
      const typeName = inventoryTypeNameOf(item);
      result[typeName] = (result[typeName] ?? 0) + 1;
      return result;
    }, {}),
  )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxCategory = categories[0]?.[1] ?? 1;
  const recent = [...items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5);
  const stat = (
    label: string,
    value: string,
    helper: string,
    icon: 'clock' | 'shield',
  ) => (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-3 text-2xl font-semibold text-slate-950">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-hover)] text-primary">
          <Icon name={icon} className="h-5 w-5" />
        </div>
      </div>
      <p className="mt-4 text-xs text-slate-500">{helper}</p>
    </div>
  );

  return (
    <>
      <section className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Olá, {user.name.split(' ')[0]}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Resumo do inventário
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            Acompanhe os bens cadastrados, as aprovações pendentes e a situação de uso.
          </p>
        </div>
      </section>

      {loading ? (
        <div className="rounded-2xl border bg-white p-8 text-sm text-slate-500">
          Carregando resumo…
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2">
            {stat('Bens ativos', formatQuantity(active.length), 'Aprovados; situação de uso exibida separadamente', 'shield')}
            {stat(
              isInventoryManager ? 'Seus pedidos pendentes' : 'Tipos aguardando aprovação',
              formatQuantity(pendingTypes.length),
              isInventoryManager ? 'Tipos que você enviou e aguardam análise' : 'Novos tipos mestre que precisam de revisão',
              'clock',
            )}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div>
                <h2 className="text-lg font-semibold text-slate-950">
                  {isInventoryManager ? 'Seus tipos aguardando aprovação' : 'Tipos aguardando aprovação'}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {isInventoryManager
                    ? 'Acompanhe os pedidos de tipo que você enviou para análise.'
                    : 'A aprovação libera o tipo para movimentações de estoque.'}
                </p>
              </div>

              <div className="mt-5 divide-y divide-slate-100">
                {pendingTypes.slice(0, 5).map((type) => (
                  <div key={type.id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">{type.name}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {[type.category, type.subcategory, type.standardizedCode].filter(Boolean).join(' · ') || 'Sem classificação adicional'}
                      </p>
                    </div>
                    {user.role === 'adm' && approveType && rejectType && (
                      <>
                        <AppIconButton
                          label="Aprovar tipo"
                          onClick={() => approveType(type)}
                          className="text-emerald-600"
                        >
                          <Icon name="check" className="h-4 w-4" />
                        </AppIconButton>
                        <AppIconButton
                          label="Rejeitar tipo"
                          onClick={() => rejectType(type)}
                          className="text-rose-600"
                        >
                          <Icon name="close" className="h-4 w-4" />
                        </AppIconButton>
                      </>
                    )}
                  </div>
                ))}
                {pendingTypes.length === 0 && (
                  <p className="py-5 text-sm text-slate-500">
                    {isInventoryManager
                      ? 'Você não tem tipos aguardando aprovação.'
                      : 'Nenhum tipo aguardando aprovação.'}
                  </p>
                )}
              </div>

            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold text-slate-950">Bens por tipo</h2>
              <p className="mt-1 text-sm text-slate-500">Quantidade de bens em cada tipo.</p>
              <div className="mt-6 space-y-5">
                {categories.map(([name, count]) => (
                  <div key={name}>
                    <div className="mb-2 flex justify-between gap-3 text-sm">
                      <span className="truncate text-slate-700">{name}</span>
                      <b>{count}</b>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(8, count / maxCategory * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-semibold text-slate-950">Bens atualizados recentemente</h2>
            <p className="mt-1 text-sm text-slate-500">
              Os cinco bens com alterações mais recentes.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {recent.map((item) => (
                <button
                  key={item.uuid}
                  type="button"
                  onClick={() => openHistory(item)}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-left hover:border-primary"
                >
                  <div className="flex justify-between">
                    <span className="font-bold text-slate-500">{getTypeIcon(inventoryTypeNameOf(item))}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm font-semibold">
                    {inventoryTypeNameOf(item)}
                  </p>
                  <p className="mt-2 truncate text-xs text-slate-500">
                    {[item.description, dash(item.nrPatrimonio)].filter(Boolean).join(' · ')}
                  </p>
                </button>
              ))}
            </div>
            {!items.length && (
              <p className="mt-4 text-sm text-slate-500">
                Nenhum bem encontrado para seu acesso.
              </p>
            )}
          </section>
        </>
      )}
    </>
  );
}
