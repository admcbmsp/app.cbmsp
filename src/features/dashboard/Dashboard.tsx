import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import { canCreateItems, formatCurrency, formatQuantity, getTypeIcon } from '../../utils/inventory';
import type { DashboardProps } from './dashboard.types';
import { StatusBadge } from '../inventory/InventoryStatusBadges';
import { AppIconButton } from '../shared/AppIconButton';
import { dash } from '../shared/display';

export function Dashboard({ user, items, loading, navigate, openHistory, approve, reject, create }: DashboardProps) {
  const pending = items.filter((item) => item.status === 'pending');
  const active = items.filter((item) => item.status === 'active');
  const attention = items.filter((item) => item.operationalStatus && item.operationalStatus !== 'operacional');
  const knownValue = items.filter((item) => item.valor !== null);
  const totalValue = knownValue.reduce((sum, item) => sum + (item.valor ?? 0), 0);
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
    icon: 'archive' | 'clock' | 'currency' | 'shield',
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
            Bom trabalho, {user.name.split(' ')[0]}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Visão geral do patrimônio
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            Resumo calculado com todas as páginas acessíveis pela API para seu perfil.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => navigate('inventory')}>
            <Icon name="archive" className="h-4 w-4" />
            Consultar estoque
          </Button>
          {canCreateItems(user.role) && (
            <Button onClick={create}>
              <Icon name="plus" className="h-4 w-4" />
              Novo item
            </Button>
          )}
        </div>
      </section>

      {loading ? (
        <div className="rounded-2xl border bg-white p-8 text-sm text-slate-500">
          Carregando resumo do servidor…
        </div>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {stat('Itens visíveis', formatQuantity(items.length), 'Todas as páginas retornadas pela API', 'archive')}
            {stat('Pendências', formatQuantity(pending.length), 'Aguardando decisão administrativa', 'clock')}
            {stat(
              'Valor informado',
              formatCurrency(totalValue),
              `${formatQuantity(knownValue.length)} item(ns) com valor conhecido`,
              'currency',
            )}
            {stat(
              'Atenção operacional',
              formatQuantity(attention.length),
              `${formatQuantity(items.filter((item) => item.status === 'deactivated').length)} item(ns) desativado(s)`,
              'shield',
            )}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">Pendências recentes</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Registros pendentes consultados no servidor.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('inventory')}
                  className="text-xs font-bold text-primary"
                >
                  Ver estoque →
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
                ))}
                {pending.length === 0 && (
                  <p className="py-5 text-sm text-slate-500">Nenhuma pendência visível.</p>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Ativos</p>
                  <p className="mt-2 text-2xl font-semibold">{formatQuantity(active.length)}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Atenção operacional</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {formatQuantity(attention.length)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold text-slate-950">Distribuição por catálogo</h2>
              <p className="mt-1 text-sm text-slate-500">Contagem dos itens físicos por tipo.</p>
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
            <h2 className="text-lg font-semibold text-slate-950">Atualizados recentemente</h2>
            <p className="mt-1 text-sm text-slate-500">
              Amostra ordenada pela atualização do servidor.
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
                Nenhum item disponível para este perfil.
              </p>
            )}
          </section>
        </>
      )}
    </>
  );
}
