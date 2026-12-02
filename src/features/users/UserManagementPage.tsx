import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Button } from '../../library';
import type { ManagedUserDto } from '../../services/api/dto';
import type { UserRole } from '../../types/domain';
import { getRoleLabel } from '../../utils/inventory';
import { errorText } from '../shared/display';
import { EditUserRoleDialog } from './EditUserRoleDialog';

interface UserManagementPageProps {
  users: ManagedUserDto[];
  currentUserEmail: string;
  loading: boolean;
  error: string;
  onRetry: () => void;
  onUpdateRole: (email: string, role: UserRole) => Promise<void>;
}

const roleClasses: Record<UserRole, string> = {
  reader: 'bg-slate-100 text-slate-700',
  almoxarife: 'bg-sky-100 text-sky-800',
  adm: 'bg-emerald-100 text-emerald-800',
};

const accountStatus = (user: ManagedUserDto) => {
  if (!user.active) return 'Acesso suspenso';
  if (user.profileEnabled === false) return 'Perfil desativado';
  if (user.profileEnabled === null) return 'Aguardando primeiro acesso';
  return 'Acesso ativo';
};

export function UserManagementPage({
  users,
  currentUserEmail,
  loading,
  error,
  onRetry,
  onUpdateRole,
}: UserManagementPageProps) {
  const [selectedUser, setSelectedUser] = useState<ManagedUserDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const closeDialog = () => {
    if (saving) return;
    setSelectedUser(null);
    setSaveError('');
  };

  const saveRole = async (role: UserRole) => {
    if (!selectedUser) return;
    setSaving(true);
    setSaveError('');
    try {
      await onUpdateRole(selectedUser.email, role);
      setSelectedUser(null);
    } catch (failure) {
      setSaveError(errorText(failure));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="user-management-title">
      <header className="mb-6">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Administração</p>
        <h1 id="user-management-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
          Usuários
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Consulte as contas autorizadas e ajuste o perfil de acesso.
        </p>
      </header>

      <section className="overflow-hidden rounded border border-slate-200 bg-white shadow-sm" aria-label="Contas autorizadas">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Contas autorizadas</h2>
            <p className="mt-1 text-xs text-slate-500">{users.length} {users.length === 1 ? 'conta' : 'contas'}</p>
          </div>
          {error && (
            <Button type="button" variant="secondary" onClick={onRetry} className="min-h-9 px-3 text-xs">
              Tentar novamente
            </Button>
          )}
        </div>

        {loading ? (
          <p role="status" className="px-5 py-10 text-center text-sm text-slate-500">Carregando usuários…</p>
        ) : error ? (
          <p role="alert" className="px-5 py-10 text-center text-sm text-rose-700">{error}</p>
        ) : users.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">Nenhuma conta autorizada.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {users.map((user) => {
              const isCurrentUser = user.email.trim().toLowerCase() === currentUserEmail.trim().toLowerCase();
              return (
                <li key={user.email}>
                  <div className="flex min-h-[76px] flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap sm:px-6">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[var(--color-hover)] text-primary">
                      <Icon name="user" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                      <p className="mt-1 truncate text-xs text-slate-500">{user.email}</p>
                      <p className="mt-1 text-xs text-slate-400">{accountStatus(user)}</p>
                    </div>
                    <div className="ml-[52px] flex items-center gap-3 sm:ml-0">
                      <span className={`rounded px-2.5 py-1 text-xs font-semibold ${roleClasses[user.role]}`}>
                        {getRoleLabel(user.role)}
                      </span>
                      {isCurrentUser ? (
                        <span className="text-xs text-slate-400">Você</span>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Editar perfil de ${user.name}`}
                          onClick={() => { setSaveError(''); setSelectedUser(user); }}
                          className="inline-flex min-h-9 items-center gap-1 rounded px-2 text-xs font-semibold text-primary hover:bg-[var(--color-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                        >
                          Editar <Icon name="chevron-right" className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selectedUser && (
        <EditUserRoleDialog
          key={selectedUser.email}
          user={selectedUser}
          busy={saving}
          error={saveError}
          onClose={closeDialog}
          onSave={saveRole}
        />
      )}
    </section>
  );
}
