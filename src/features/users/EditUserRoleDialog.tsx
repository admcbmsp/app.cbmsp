import { useState } from 'react';
import type { FormEvent } from 'react';
import { Icon } from '../../components/Icon';
import { Button, SelectField } from '../../library';
import type { ManagedUserDto } from '../../services/api/dto';
import type { UserRole } from '../../types/domain';
import { getRoleLabel } from '../../utils/inventory';
import { useDialogAccessibility } from '../shared/useDialogAccessibility';

const userRoles: UserRole[] = ['reader', 'almoxarife', 'adm'];

interface EditUserRoleDialogProps {
  user: ManagedUserDto;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSave: (role: UserRole) => Promise<void>;
}

export function EditUserRoleDialog({ user, busy, error, onClose, onSave }: EditUserRoleDialogProps) {
  const [role, setRole] = useState<UserRole>(user.role);
  const dialogRef = useDialogAccessibility<HTMLElement>({ active: true, onClose });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSave(role);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Fechar edição de usuário"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/50"
      />
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="managed-user-dialog-title"
        aria-describedby="managed-user-dialog-description"
        tabIndex={-1}
        className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-6"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase text-primary">Administração</p>
            <h2 id="managed-user-dialog-title" className="mt-2 text-xl font-semibold text-slate-950">
              Editar nível de acesso
            </h2>
          </div>
          <button type="button" aria-label="Fechar edição de usuário" onClick={onClose} className="rounded p-2 text-slate-500 hover:bg-slate-100">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>

        <p id="managed-user-dialog-description" className="mb-5 text-sm text-slate-500">
          A alteração será aplicada ao próximo acesso desta conta.
        </p>

        <form id="managed-user-role-form" onSubmit={(event) => { void submit(event); }} className="space-y-5">
          <div className="rounded border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="mt-1 break-all text-xs text-slate-500">{user.email}</p>
          </div>
          <SelectField
            id="managed-user-role"
            label="Perfil de acesso"
            value={role}
            onChange={(event) => setRole(event.target.value as UserRole)}
            options={userRoles.map((value) => ({ value, label: getRoleLabel(value) }))}
          />
          {error && <p role="alert" className="rounded bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" onClick={onClose} disabled={busy} className="sm:min-w-28">
              Cancelar
            </Button>
            <Button type="submit" disabled={busy || role === user.role} className="sm:min-w-36">
              {busy ? 'Salvando…' : 'Salvar perfil'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
