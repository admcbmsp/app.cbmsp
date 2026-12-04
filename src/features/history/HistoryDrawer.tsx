import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import type { InventoryTypeApprovalStatus, InventoryTypeHistoryEntryDto } from '../../services/api/dto';
import { inventoryTypeNameOf } from '../../services/api/dto';
import { InventoryTypeStatusBadge, NullableOperational, NullableState, StatusBadge } from '../inventory/InventoryStatusBadges';
import { AppIconButton } from '../shared/AppIconButton';
import { dash, formatDate } from '../shared/display';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';
import { actionLabels } from './history.constants';
import type { HistoryDrawerProps } from './history.types';

const typeStatusLabels: Record<InventoryTypeApprovalStatus, string> = {
  pending: 'Pendente',
  approved: 'Ativo',
  inactive: 'Inativo',
  rejected: 'Rejeitado',
};

function typeEventLabel(entry: InventoryTypeHistoryEntryDto) {
  if (entry.previousStatus === null) {
    return entry.nextStatus === 'approved' ? 'Tipo cadastrado como ativo' : 'Solicitação de cadastro';
  }
  if (entry.previousStatus === 'pending' && entry.nextStatus === 'approved') return 'Tipo aprovado';
  if (entry.previousStatus === 'pending' && entry.nextStatus === 'rejected') return 'Tipo rejeitado';
  if (entry.previousStatus === 'rejected' && entry.nextStatus === 'pending') return 'Tipo reenviado';
  if (entry.previousStatus === 'approved' && entry.nextStatus === 'inactive') return 'Tipo inativado';
  if (entry.previousStatus === 'inactive' && entry.nextStatus === 'approved') return 'Tipo reativado';
  return 'Situação do cadastro alterada';
}

export function HistoryDrawer({
  item,
  entries,
  loading: itemLoading,
  error: itemError,
  close,
  type = null,
  typeEntries = [],
  typeHistoryLoading = false,
  typeHistoryError = '',
}: HistoryDrawerProps) {
  const isTypeHistory = type !== null;
  const loading = isTypeHistory ? typeHistoryLoading : itemLoading;
  const error = isTypeHistory ? typeHistoryError : itemError;
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: Boolean(item || type), onClose: close });
  if (!item && !type) return null;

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
            <p className="text-xs font-bold uppercase text-primary">
              {isTypeHistory ? 'Histórico do tipo de bem' : 'Histórico do bem'}
            </p>
            <h2 id="history-dialog-title" className="mt-2 text-xl font-semibold">
              Histórico de alterações
            </h2>
            {type ? (
              <>
                <p className="mt-1 text-sm text-slate-600">{type.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {type.category ? `${type.category} · ` : ''}{type.standardizedCode || 'Cadastro do tipo'}
                </p>
              </>
            ) : item ? (
              <>
                <p className="mt-1 text-sm text-slate-600">{inventoryTypeNameOf(item)}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {item.description ? `${item.description} · ` : ''}Nº de patrimônio {dash(item.nrPatrimonio)} · EB {dash(item.eb)}
                </p>
              </>
            ) : null}
          </div>
          <AppIconButton label="Fechar histórico" onClick={close}>
            <Icon name="close" className="h-5 w-5" />
          </AppIconButton>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-6">
          {item && (
            <>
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
            </>
          )}
          {type && (
            <div className="mt-2">
              <InventoryTypeStatusBadge status={type.approvalStatus === 'approved' ? 'active' : type.approvalStatus} />
            </div>
          )}

          {loading && <p className="mt-5 text-sm text-slate-500">Carregando histórico…</p>}
          {error && <p role="alert" className="mt-5 text-sm text-rose-700">{error}</p>}

          <div className="mt-5 space-y-3">
            {type ? typeEntries.map((entry) => (
              <article key={entry.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex justify-between gap-3">
                  <p className="text-sm font-semibold">{typeEventLabel(entry)}</p>
                  <time className="text-[11px] text-slate-400">{formatDate(entry.occurredAt)}</time>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  {entry.previousStatus
                    ? `${typeStatusLabels[entry.previousStatus]} → ${typeStatusLabels[entry.nextStatus]}`
                    : typeStatusLabels[entry.nextStatus]}
                </p>
                <p className="mt-2 text-[11px] text-slate-400">
                  Por {entry.actorName || 'Responsável não informado'}
                </p>
                {entry.note && <p className="mt-2 text-xs leading-5 text-slate-600">Motivo: {entry.note}</p>}
              </article>
            )) : entries.map((entry) => (
              <article key={entry.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex justify-between gap-3">
                  <p className="text-sm font-semibold">{actionLabels[entry.action] ?? 'Alteração'}</p>
                  <time className="text-[11px] text-slate-400">{formatDate(entry.timestamp)}</time>
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-600">{entry.summary}</p>
                <p className="mt-2 text-[11px] text-slate-400">
                  Por {entry.userName || 'Responsável não informado'}
                </p>
                {entry.documentReference && (
                  <p className="mt-1 text-[11px] text-slate-400">Documento: {entry.documentReference}</p>
                )}
              </article>
            ))}
          </div>

          {!loading && !error && (type ? typeEntries.length : entries.length) === 0 && (
            <p className="mt-5 text-sm text-slate-500">
              {type
                ? 'Ainda não há alterações de situação registradas para este tipo.'
                : 'Ainda não há alterações registradas para este bem.'}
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
