import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Icon } from './components/Icon';
import { InventoryShell } from './layouts/InventoryShell';
import { ApiError, createInventoryItem, patchUserPreferences, reviewInventoryItem, updateInventoryItem, updateMyProfile } from './services/api';
import type {
  InventoryItemDto as InventoryItem,
  InventoryWritePayloadDto as InventoryWritePayload,
} from './services/api/dto';
import type { AppPage } from './types/app';
import type { InventoryModalState } from './features/inventory/inventory.types';
import type { Toast } from './features/shared/shared.types';
import type { UserPreferencesDto, UserPreferencesPatchDto } from './services/api/dto';
import { applyTheme, clearLegacyThemePreference, getInitialTheme, getLegacyThemePreference, getSystemTheme } from './theme/theme';
import type { ThemeMode } from './theme/theme';
import { useAuth } from './features/auth/useAuth';
import { LoginScreen } from './features/auth/LoginScreen';
import { useDashboardInventory } from './features/dashboard/useDashboardInventory';
import { Dashboard } from './features/dashboard/Dashboard';
import { useInventoryExport } from './features/export/useInventoryExport';
import { ExportModal } from './features/export/ExportModal';
import { HistoryDrawer } from './features/history/HistoryDrawer';
import { useHistoryEntries } from './features/history/useHistoryEntries';
import { InventoryPage } from './features/inventory/InventoryPage';
import { ItemModal } from './features/inventory/ItemModal';
import { AppIconButton } from './features/shared/AppIconButton';
import { errorText } from './features/shared/display';
import { ProfilePage } from './features/profile/ProfilePage';
import type { ProfileFormValues } from './features/profile/profile.types';

function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [page, setPage] = useState<AppPage>('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [modal, setModal] = useState<InventoryModalState>(null);
  const [toast, setToast] = useState<Toast>(null);
  const { session, authReady, authBusy, authMessage, login, signUp, logout: logoutAuth, invalidateSession, updateSessionProfile } = useAuth();
  const [preferenceOverride, setPreferenceOverride] = useState<{ userId: string; preferences: UserPreferencesDto } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const preferences: UserPreferencesDto = session
    ? (preferenceOverride?.userId === session.id ? preferenceOverride.preferences : session.preferences ?? {})
    : {};
  const themeMigrationUserId = useRef<string | null>(null);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleApiError = useCallback((error: unknown) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      invalidateSession(error.message);
    }
  }, [invalidateSession]);

  const savePreferences = useCallback(async (patch: UserPreferencesPatchDto) => {
    const userId = session?.id;
    if (!userId) throw new Error('Entre novamente para salvar suas preferências.');
    try {
      const saved = await patchUserPreferences(patch);
      setPreferenceOverride({ userId, preferences: saved });
      return saved;
    } catch (error) {
      handleApiError(error);
      setToast({ message: `Não foi possível salvar a preferência. ${errorText(error)}`, tone: 'info' });
      throw error;
    }
  }, [handleApiError, session?.id]);

  useEffect(() => {
    if (!session) {
      themeMigrationUserId.current = null;
      setPreferenceOverride(null);
      setTheme(getInitialTheme());
      return;
    }
    if (themeMigrationUserId.current === session.id) return;
    themeMigrationUserId.current = session.id;

    if (preferences.theme === 'dark' || preferences.theme === 'light') {
      setTheme(preferences.theme);
      clearLegacyThemePreference();
      return;
    }

    const legacyTheme = getLegacyThemePreference();
    setTheme(legacyTheme ?? getSystemTheme());
    if (legacyTheme) {
      void savePreferences({ theme: legacyTheme })
        .then(clearLegacyThemePreference)
        .catch(() => undefined);
    } else {
      clearLegacyThemePreference();
    }
  }, [session?.id, preferences.theme, savePreferences]);

  const { items: dashboardItems, role: dashboardRole, loading: dashboardLoading, error: dashboardError } = useDashboardInventory({
    active: page === 'dashboard',
    userId: session?.id,
    userRole: session?.role ?? null,
    refreshKey,
    onApiError: handleApiError,
  });
  const { entries: history, loading: historyLoading, error: historyError } = useHistoryEntries(historyItem?.uuid, handleApiError);

  const exportError = useCallback((error: unknown) => {
    handleApiError(error);
    setToast({ message: errorText(error), tone: 'info' });
  }, [handleApiError]);
  const exportCompleted = useCallback((message: string) => {
    setToast({ message, tone: 'success' });
  }, []);
  const { items: exportItems, loading: exportLoading, prepare: prepareExport, close: closeExport, exportAll, exportPage } = useInventoryExport({
    onError: exportError,
    onExported: exportCompleted,
  });

  useLayoutEffect(() => {
    setHistoryItem(null);
    setModal(null);
    closeExport();
  }, [session?.role, closeExport]);

  const handleLogin = async (email: string, password: string) => {
    if (await login(email, password)) setPage('dashboard');
  };
  const handleSignUp = async (name: string, email: string, password: string) => {
    if (await signUp(name, email, password)) setPage('dashboard');
  };
  const logout = async () => {
    await logoutAuth();
    setHistoryItem(null);
    setModal(null);
    closeExport();
    setToast(null);
  };
  const changed = () => setRefreshKey((value) => value + 1);
  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    void savePreferences({ theme: nextTheme }).catch(() => undefined);
  };

  const save = async (payload: InventoryWritePayload, item: InventoryItem | null) => {
    try {
      if (item) await updateInventoryItem(item.uuid, payload);
      else await createInventoryItem(payload);
    } catch (error) {
      handleApiError(error);
      throw error;
    }
    setModal(null);
    setHistoryItem(null);
    changed();
    setToast({
      message: item ? 'Registro atualizado com sucesso.' : `Item cadastrado como ${session?.role === 'adm' ? 'ativo' : 'pendente'}.`,
      tone: 'success',
    });
  };

  const saveProfile = async (values: ProfileFormValues) => {
    if (!session) throw new Error('Entre novamente para atualizar seu perfil.');
    setProfileSaving(true);
    try {
      const updatedProfile = await updateMyProfile({
        name: `${values.firstName} ${values.lastName}`.trim(),
        patente: values.patente || null,
        unidade: values.unidade.trim() || null,
        telefoneContato: values.telefoneContato || null,
      });
      updateSessionProfile({
        ...session,
        ...updatedProfile,
        preferences: updatedProfile.preferences ?? session.preferences,
      });
      setToast({ message: 'Perfil atualizado com sucesso.', tone: 'success' });
    } catch (error) {
      handleApiError(error);
      throw error;
    } finally {
      setProfileSaving(false);
    }
  };

  const review = async (item: InventoryItem, action: 'approve' | 'reject') => {
    if (session?.role !== 'adm' || item.status !== 'pending') return;
    try {
      await reviewInventoryItem(item.uuid, action);
      setHistoryItem(null);
      changed();
      setToast({
        message: action === 'approve' ? 'Patrimônio aprovado.' : 'Patrimônio rejeitado.',
        tone: action === 'approve' ? 'success' : 'info',
      });
    } catch (error) {
      handleApiError(error);
      setToast({ message: errorText(error), tone: 'info' });
    }
  };

  if (!authReady) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">Verificando sessão…</main>;
  }

  if (!session) {
    return <LoginScreen onLogin={handleLogin} onSignUp={handleSignUp} message={authMessage} busy={authBusy} />;
  }

  return <>
    <InventoryShell
      user={session}
      page={page}
      onNavigate={setPage}
      onLogout={() => { void logout(); }}
      onExportAll={() => { void prepareExport(); }}
      theme={theme}
      onToggleTheme={toggleTheme}
    >
      {dashboardError && page === 'dashboard' && (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {dashboardError}
        </div>
      )}
      {page === 'dashboard'
        ? <Dashboard
            user={session}
            items={dashboardRole === session.role ? dashboardItems : []}
            loading={dashboardLoading || dashboardRole !== session.role}
            navigate={setPage}
            openHistory={setHistoryItem}
            approve={(item) => { void review(item, 'approve'); }}
            reject={(item) => { void review(item, 'reject'); }}
            create={() => setModal({ mode: 'create' })}
          />
        : page === 'profile'
          ? <ProfilePage user={session} saving={profileSaving} onSave={saveProfile} onApiError={handleApiError} />
          : <InventoryPage
            user={session}
            preferences={preferences}
            savePreferences={savePreferences}
            refreshKey={refreshKey}
            onError={handleApiError}
            openHistory={setHistoryItem}
            edit={(item) => setModal({ mode: 'edit', item })}
            approve={(item) => { void review(item, 'approve'); }}
            reject={(item) => { void review(item, 'reject'); }}
            create={() => setModal({ mode: 'create' })}
            exportPage={exportPage}
          />}
    </InventoryShell>
    <HistoryDrawer item={historyItem} entries={history} loading={historyLoading} error={historyError} close={() => setHistoryItem(null)} />
    {modal && <ItemModal
      key={modal.mode === 'edit' ? modal.item.uuid : 'create'}
      item={modal.mode === 'edit' ? modal.item : null}
      role={session.role}
      close={() => setModal(null)}
      save={save}
      onApiError={handleApiError}
    />}
    {exportLoading && <div role="status" className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-950 px-4 py-3 text-sm text-white shadow-xl">Carregando todas as páginas…</div>}
    {exportItems && <ExportModal count={exportItems.length} close={closeExport} exportAs={exportAll} />}
    {toast && <div role="status" className="fixed bottom-5 right-5 z-[60] flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-xl">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <Icon name={toast.tone === 'success' ? 'check' : 'info'} className="h-4 w-4" />
      </div>
      <div className="flex-1 text-sm font-semibold text-slate-800">
        {toast.message}
        <p className="mt-1 text-xs font-normal text-slate-500">Confirmação recebida do servidor.</p>
      </div>
      <AppIconButton label="Fechar mensagem" onClick={() => setToast(null)}>
        <Icon name="close" className="h-4 w-4" />
      </AppIconButton>
    </div>}
  </>;
}

export default App;
