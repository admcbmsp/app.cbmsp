import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import { canCreateItems, formatQuantity, getTypeIcon } from '../../utils/inventory';
import type { DashboardProps } from './dashboard.types';
import { StatusBadge } from '../inventory/InventoryStatusBadges';
import { AppIconButton } from '../shared/AppIconButton';
import { dash } from '../shared/display';

export function Dashboard({ user, items, loading, navigate, onViewPendingApprovals, openHistory, approve, reject, create }: DashboardProps) {
  const pending = items.filter((item) => item.status === 'pending');
  const active = items.filter((item) => item.status === 'active');
  const categories = Object.entries(
    items.reduce<Record<string, number>>((result, item) => {
      result[item.type] = (result[item.type] ?? 0) + 1;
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
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate('inventory')}>
            <Icon name="archive" className="h-4 w-4" />
            Ver inventário
          </Button>
          {canCreateItems(user.role) && (
            <Button onClick={create}>
              <Icon name="plus" className="h-4 w-4" />
              Cadastrar bem
            </Button>
          )}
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
            {stat('Aguardando aprovação', formatQuantity(pending.length), 'Cadastros que o administrador precisa revisar', 'clock')}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">Aprovações pendentes</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Cadastros que aguardam a aprovação do administrador.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onViewPendingApprovals ? onViewPendingApprovals() : navigate('inventory')}
                  className="text-xs font-bold text-primary"
                >
                  Ver inventário →
                </button>
              </div>

              <div className="mt-5 divide-y divide-slate-100">
                {pending.slice(0, 5).map((item) => (
                  <div key={item.uuid} className="flex items-center gap-3 py-3">
                    <button
                      type="button"
                      onClick={() => openHistory(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {item.description || item.type}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {dash(item.nrPatrimonio)} · {item.type}
                      </p>
                    </button>
                    <StatusBadge status={item.status} />
                    {user.role === 'adm' && (
                      <>
                        <AppIconButton
                          label="Aprovar cadastro"
                          onClick={() => approve(item)}
                          className="text-emerald-600"
                        >
                          <Icon name="check" className="h-4 w-4" />
                        </AppIconButton>
                        <AppIconButton
                          label="Não aprovar cadastro"
                          onClick={() => reject(item)}
                          className="text-rose-600"
                        >
                          <Icon name="close" className="h-4 w-4" />
                        </AppIconButton>
                      </>
                    )}
                  </div>
                ))}
                {pending.length === 0 && (
                  <p className="py-5 text-sm text-slate-500">Nenhuma aprovação pendente.</p>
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
                    <span className="font-bold text-slate-500">{getTypeIcon(item.type)}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="mt-3 line-clamp-2 text-sm font-semibold">
                    {item.description || item.type}
                  </p>
                  <p className="mt-2 truncate text-xs text-slate-500">
                    {dash(item.nrPatrimonio)}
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
