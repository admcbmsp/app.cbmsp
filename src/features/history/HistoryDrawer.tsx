import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import type { HistoryDrawerProps } from './history.types';
import { AppIconButton } from '../shared/AppIconButton';
import { dash, formatDate } from '../shared/display';
import { inventoryTypeNameOf } from '../../services/api/dto';
import { actionLabels } from './history.constants';
import { NullableOperational, NullableState, StatusBadge } from '../inventory/InventoryStatusBadges';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';

export function HistoryDrawer({ item, entries, loading, error, close }: HistoryDrawerProps) {
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: Boolean(item), onClose: close });
  if (!item) return null;
  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button
        type="button"
        aria-label="Fechar detalhes"
        onClick={close}
        className="absolute inset-0 bg-slate-950/40"
      />
      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-dialog-title"
        tabIndex={-1}
        className="relative flex h-full w-full max-w-xl flex-col bg-white shadow-2xl"
      >
        <header className="flex justify-between border-b border-slate-100 px-6 py-5">
          <div>
            <p className="text-xs font-bold uppercase text-primary">Histórico do bem</p>
            <h2 id="history-dialog-title" className="mt-2 text-xl font-semibold">
              Histórico de alterações
            </h2>
            <p className="mt-1 text-sm text-slate-600">{inventoryTypeNameOf(item)}</p>
            <p className="mt-1 text-xs text-slate-500">
              {item.description ? `${item.description} · ` : ''}Nº de patrimônio {dash(item.nrPatrimonio)} · EB {dash(item.eb)}
            </p>
          </div>
          <AppIconButton label="Fechar histórico" onClick={close}>
            <Icon name="close" className="h-5 w-5" />
          </AppIconButton>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={item.status} />
            <NullableState state={item.state} />
            <NullableOperational status={item.operationalStatus} />
          </div>

          <div className="mt-6 rounded-2xl bg-slate-50 p-4">
            <p className="text-[10px] font-bold uppercase text-slate-400">Última movimentação</p>
            <p className="mt-2 text-sm font-semibold">{formatDate(item.lastTimeTouched)}</p>
            <p className="mt-1 text-xs text-slate-500">Alterações registradas para este bem.</p>
          </div>

          {loading && <p className="mt-5 text-sm text-slate-500">Carregando histórico…</p>}

          <div className="mt-5 space-y-3">
            {entries.map((entry) => (
              <article key={entry.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex justify-between gap-3">
                  <p className="text-sm font-semibold">
                    {actionLabels[entry.action] ?? 'Alteração'}
                  </p>
                  <time className="text-[11px] text-slate-400">
                    {formatDate(entry.timestamp)}
                  </time>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-600">{entry.summary}</p>
                <p className="mt-2 text-[11px] text-slate-400">
                  Por {entry.userName || 'Responsável não informado'}
                </p>
                {entry.documentReference && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Documento: {entry.documentReference}
                  </p>
                )}
              </article>
            ))}
          </div>

          {!loading && !error && entries.length === 0 && (
            <p className="mt-5 text-sm text-slate-500">
              Ainda não há alterações registradas para este bem.
            </p>
          )}
        </div>

        <footer className="border-t border-slate-100 p-5">
          <Button variant="ghost" onClick={close} className="w-full">
            Fechar histórico
          </Button>
        </footer>
      </aside>
    </div>
  );
}
