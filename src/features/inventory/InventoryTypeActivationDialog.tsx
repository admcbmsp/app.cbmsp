import { Button } from '../../library';
import type { InventoryTypeDto } from '../../services/api/dto';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';

export type InventoryTypeActivationAction = 'approve' | 'reactivate';

interface InventoryTypeActivationDialogProps {
  type: InventoryTypeDto;
  action: InventoryTypeActivationAction;
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function InventoryTypeActivationDialog({
  type,
  action,
  busy,
  error,
  onClose,
  onConfirm,
}: InventoryTypeActivationDialogProps) {
  const isApproval = action === 'approve';
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Fechar confirmação"
        onClick={onClose}
        disabled={busy}
        className="absolute inset-0 bg-slate-950/50 disabled:cursor-wait"
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inventory-type-activation-title"
        aria-describedby="inventory-type-activation-description"
        tabIndex={-1}
        className="relative w-full rounded-t-3xl bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-6"
      >
        <p className="text-xs font-bold uppercase text-primary">Confirmação</p>
        <h2 id="inventory-type-activation-title" className="mt-2 text-xl font-semibold text-slate-950">
          {isApproval ? 'Aprovar novo tipo de bem?' : 'Reativar tipo de bem?'}
        </h2>
        <p id="inventory-type-activation-description" className="mt-3 text-sm text-slate-600">
          {isApproval
            ? 'Ao aprovar, o tipo ficará ativo e poderá receber novos bens concretos.'
            : 'Ao reativar, o tipo ficará ativo e poderá receber novos bens concretos.'}
        </p>
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-sm font-semibold text-slate-900">{type.name}</p>
          <p className="mt-1 text-xs text-slate-500">Situação atual: {isApproval ? 'Pendente' : 'Inativo'}</p>
        </div>
        {error && <p role="alert" className="mt-4 rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy} className="sm:min-w-28">
            Cancelar
          </Button>
          <Button type="button" onClick={onConfirm} loading={busy} className="sm:min-w-36">
            {isApproval ? 'Confirmar aprovação' : 'Confirmar reativação'}
          </Button>
        </div>
      </section>
    </div>
  );
}
