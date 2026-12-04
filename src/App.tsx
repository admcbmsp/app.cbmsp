import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { InventoryShell } from './layouts/InventoryShell';
import {
  ApiError,
  createInventoryMovement,
  listManagedUsers,
  listInventoryTypes,
  listMyInventoryTypeRequests,
  listMyPendingInventoryTypes,
  patchUserPreferences,
  requestInventoryWriteOff,
  requestInventoryType,
  resubmitInventoryType,
  reviewInventoryItem,
  reviewInventoryType,
  reviewInventoryWriteOffRequest,
  setInventoryTypeActive,
  updateManagedUserRole as updateManagedUserRoleApi,
  updateInventoryItem,
  updateMyProfile,
} from './services/api';
import { isSupabaseConfigured } from './services/supabase';
import type {
  InventoryItemDto as InventoryItem,
  InventoryMovementRequestDto,
  InventoryTypeDto,
  InventoryTypeRequestHistoryDto,
  InventoryTypeRequestDto,
  InventoryWriteOffRequestDto,
  InventoryWritePayloadDto as InventoryWritePayload,
  ManagedUserDto,
} from './services/api/dto';
import type { UserRole } from './types/domain';
import type { AppPage } from './types/app';
import type { InventoryModalState } from './features/inventory/inventory.types';
import type { Toast, ToastMessage } from './features/shared/shared.types';
import type { UserPreferencesDto, UserPreferencesPatchDto } from './services/api/dto';
import { applyTheme, clearLegacyThemePreference, getInitialTheme, getLegacyThemePreference, getSystemTheme } from './theme/theme';
import type { ThemeMode } from './theme/theme';
import { useAuth } from './features/auth/useAuth';
import { LoginScreen } from './features/auth/LoginScreen';
import { Dashboard } from './features/dashboard/Dashboard';
import { useInventoryExport } from './features/export/useInventoryExport';
import { ExportModal } from './features/export/ExportModal';
import { HistoryDrawer } from './features/history/HistoryDrawer';
import { useHistoryEntries } from './features/history/useHistoryEntries';
import { useInventoryTypeHistory } from './features/history/useInventoryTypeHistory';
import { InventoryPage } from './features/inventory/InventoryPage';
import { InventoryTypeActivationDialog } from './features/inventory/InventoryTypeActivationDialog';
import type { InventoryTypeActivationAction } from './features/inventory/InventoryTypeActivationDialog';
import { ItemModal } from './features/inventory/ItemModal';
import { InventoryMovementPage } from './features/inventory/InventoryMovementPage';
import { InventoryTypeRequestPage } from './features/inventory/InventoryTypeRequestPage';
import { errorText } from './features/shared/display';
import { ToastViewport } from './features/shared/ToastViewport';
import { isAppProfileReady } from './features/profile/profile.utils';
import { canAccessDashboard } from './utils/inventory';
import { ProfilePage } from './features/profile/ProfilePage';
import type { ProfileFormValues } from './features/profile/profile.types';
import { UserManagementPage } from './features/users/UserManagementPage';
import { getAppRouteDetails, getAppRouteHash, isValidAppRouteHash, parseAppRoute, updateAppRouteUrl } from './utils/appRouting';

const isInventoryWorkflowPage = (route: AppPage) => (
  route === 'inventory/types/new' || route === 'inventory/movements/new'
);

const pageForRole = (requestedPage: AppPage, role: UserRole): AppPage => {
  if (requestedPage === 'users' && role !== 'adm') {
    return canAccessDashboard(role) ? 'dashboard' : 'inventory';
  }
  if (!canAccessDashboard(role)
    && (requestedPage === 'dashboard' || isInventoryWorkflowPage(requestedPage))) {
    return 'inventory';
  }
  return requestedPage;
};

function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [page, setPage] = useState<AppPage>(() => {
    const initialRoute = parseAppRoute(window.location.hash);
    return initialRoute === 'login' ? 'dashboard' : initialRoute;
  });
  const pendingRoutePage = useRef<AppPage | null>(null);
  const [selectedInventoryType, setSelectedInventoryType] = useState(() => getAppRouteDetails(window.location.hash));
  const [refreshKey, setRefreshKey] = useState(0);
  const [historyItem, setHistoryItem] = useState<InventoryItem | null>(null);
  const [historyType, setHistoryType] = useState<InventoryTypeDto | null>(null);
  const [pendingInventoryTypes, setPendingInventoryTypes] = useState<InventoryTypeDto[]>([]);
  const [myInventoryTypeRequests, setMyInventoryTypeRequests] = useState<InventoryTypeRequestHistoryDto[]>([]);
  const [requestHistoryLoading, setRequestHistoryLoading] = useState(false);
  const [requestHistoryError, setRequestHistoryError] = useState('');
  const [managedUsers, setManagedUsers] = useState<ManagedUserDto[]>([]);
  const [managedUsersLoading, setManagedUsersLoading] = useState(false);
  const [managedUsersError, setManagedUsersError] = useState('');
  const [modal, setModal] = useState<InventoryModalState>(null);
  const [pendingTypeActivation, setPendingTypeActivation] = useState<{
    type: InventoryTypeDto;
    action: InventoryTypeActivationAction;
  } | null>(null);
  const [typeActivationBusy, setTypeActivationBusy] = useState(false);
  const [typeActivationError, setTypeActivationError] = useState('');
  const [toast, setToast] = useState<Toast>(null);
  const { session, authReady, authBusy, authMessage, login, signUp, logout: logoutAuth, invalidateSession, updateSessionProfile } = useAuth();
  const currentPage = session && !isAppProfileReady(session)
    ? 'profile'
    : session
      ? pageForRole(page, session.role)
      : page;
  const [preferenceOverride, setPreferenceOverride] = useState<{ userId: string; preferences: UserPreferencesDto } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const preferences: UserPreferencesDto = session
    ? (preferenceOverride?.userId === session.id ? preferenceOverride.preferences : session.preferences ?? {})
    : {};
  const themeMigrationUserId = useRef<string | null>(null);
  const sessionId = session?.id;

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const syncRouteFromLocation = () => {
      if (!authReady) return;

      const currentHash = window.location.hash;
      const validHash = isValidAppRouteHash(currentHash);
      const requestedRoute = parseAppRoute(currentHash);
      const requestedDetails = requestedRoute === 'details' ? getAppRouteDetails(currentHash) : null;

      if (!session) {
        if (validHash && requestedRoute !== 'login') {
          pendingRoutePage.current = requestedRoute;
          if (requestedRoute === 'details') {
            setSelectedInventoryType((current) => (
              current?.inventoryTypeId === requestedDetails?.inventoryTypeId
                && current?.description === requestedDetails?.description
                ? current
                : requestedDetails
            ));
          }
        }
        updateAppRouteUrl('login', true);
        return;
      }

      let nextPage: AppPage = !validHash || requestedRoute === 'login'
        ? pendingRoutePage.current ?? 'dashboard'
        : requestedRoute;
      pendingRoutePage.current = null;

      const profileReady = isAppProfileReady(session);
      if (!profileReady) nextPage = 'profile';
      else nextPage = pageForRole(nextPage, session.role);

      const nextInventoryType = requestedRoute === 'details'
        ? requestedDetails
        : requestedRoute === 'login' && nextPage === 'details'
          ? selectedInventoryType
          : null;
      setPage(nextPage);
      setSelectedInventoryType((current) => (
        current?.inventoryTypeId === nextInventoryType?.inventoryTypeId
          && current?.description === nextInventoryType?.description
          ? current
          : nextInventoryType
      ));

      const expectedHash = getAppRouteHash(nextPage, nextPage === 'details' ? nextInventoryType : null);
      if (!validHash
        || requestedRoute === 'login'
        || (!profileReady && requestedRoute !== 'profile')
        || currentHash !== expectedHash) {
        updateAppRouteUrl(nextPage, true, nextPage === 'details' ? nextInventoryType : null);
      }
    };

    window.addEventListener('popstate', syncRouteFromLocation);
    window.addEventListener('hashchange', syncRouteFromLocation);
    syncRouteFromLocation();
    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation);
      window.removeEventListener('hashchange', syncRouteFromLocation);
    };
  }, [authReady, selectedInventoryType, session]);

  useEffect(() => {
    if (authMessage) {
      setToast({ message: authMessage.text, tone: authMessage.tone });
      return;
    }
    if (authReady && !session && !isSupabaseConfigured) {
      setToast({
        message: 'O acesso ao sistema ainda não está configurado. Avise o suporte.',
        tone: 'warning',
      });
    }
  }, [authMessage, authReady, session]);

  const handleApiError = useCallback((error: unknown) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      invalidateSession(error.message);
    }
  }, [invalidateSession]);

  const reportError = useCallback((error: unknown) => {
    handleApiError(error);
    setToast({ message: errorText(error), tone: 'error' });
  }, [handleApiError]);

  useEffect(() => {
    setPendingInventoryTypes([]);
    if (!session || !['adm', 'almoxarife'].includes(session.role)) {
      return undefined;
    }
    let active = true;
    const controller = new AbortController();
    const pendingRequest = session.role === 'adm'
      ? listInventoryTypes('', 0, 100, 'pending', { signal: controller.signal })
      : listMyPendingInventoryTypes(0, 100, { signal: controller.signal });
    void pendingRequest
      .then((result) => { if (active) setPendingInventoryTypes(result.items); })
      .catch((failure: unknown) => {
        if (active && !(failure instanceof DOMException && failure.name === 'AbortError')) reportError(failure);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshKey, reportError, session]);

  useEffect(() => {
    if (!session || session.role !== 'almoxarife') {
      setMyInventoryTypeRequests([]);
      setRequestHistoryLoading(false);
      setRequestHistoryError('');
      return undefined;
    }
    if (currentPage !== 'inventory/types/new') return undefined;

    let active = true;
    const controller = new AbortController();
    setRequestHistoryLoading(true);
    setRequestHistoryError('');
    void listMyInventoryTypeRequests({ signal: controller.signal })
      .then((requests) => { if (active) setMyInventoryTypeRequests(requests); })
      .catch((failure: unknown) => {
        if (active && !(failure instanceof DOMException && failure.name === 'AbortError')) {
          setRequestHistoryError(errorText(failure));
          reportError(failure);
        }
      })
      .finally(() => { if (active) setRequestHistoryLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [currentPage, refreshKey, reportError, session]);

  useEffect(() => {
    if (!session || session.role !== 'adm' || currentPage !== 'users') {
      if (session?.role !== 'adm') setManagedUsers([]);
      return undefined;
    }

    let active = true;
    const controller = new AbortController();
    setManagedUsersLoading(true);
    setManagedUsersError('');
    void listManagedUsers({ signal: controller.signal })
      .then((users) => { if (active) setManagedUsers(users); })
      .catch((failure: unknown) => {
        if (active && !(failure instanceof DOMException && failure.name === 'AbortError')) {
          setManagedUsersError(errorText(failure));
          handleApiError(failure);
        }
      })
      .finally(() => { if (active) setManagedUsersLoading(false); });
    return () => {
      active = false;
      controller.abort();
    };
  }, [currentPage, handleApiError, refreshKey, session]);

  const showToast = useCallback((notification: ToastMessage) => {
    setToast(notification);
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const savePreferences = useCallback(async (patch: UserPreferencesPatchDto) => {
    const userId = session?.id;
    if (!userId) throw new Error('Entre novamente para salvar suas preferências.');
    try {
      const saved = await patchUserPreferences(patch);
      setPreferenceOverride({ userId, preferences: saved });
      return saved;
    } catch (error) {
      handleApiError(error);
      setToast({ message: errorText(error), tone: 'error' });
      throw error;
    }
  }, [handleApiError, session?.id]);

  useEffect(() => {
    if (!sessionId) {
      themeMigrationUserId.current = null;
      setPreferenceOverride(null);
      setTheme(getInitialTheme());
      return;
    }
    if (themeMigrationUserId.current === sessionId) return;
    themeMigrationUserId.current = sessionId;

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
  }, [sessionId, preferences.theme, savePreferences]);

  const { entries: history, loading: historyLoading, error: historyError } = useHistoryEntries(historyItem?.uuid, reportError);
  const {
    entries: typeHistory,
    loading: typeHistoryLoading,
    error: typeHistoryError,
  } = useInventoryTypeHistory(historyType?.id, reportError);

  const exportError = reportError;
  const exportCompleted = useCallback((message: string) => {
    showToast({ message, tone: 'success' });
  }, [showToast]);
  const { items: exportItems, loading: exportLoading, prepare: prepareExport, close: closeExport, exportAll } = useInventoryExport({
    onError: exportError,
    onExported: exportCompleted,
  });

  useLayoutEffect(() => {
    setHistoryItem(null);
    setHistoryType(null);
    setModal(null);
    setPendingTypeActivation(null);
    setTypeActivationError('');
    closeExport();
  }, [session?.role, closeExport]);

  const handleLogin = async (email: string, password: string) => {
    setToast(null);
    await login(email, password);
  };
  const handleSignUp = async (name: string, email: string, password: string) => {
    setToast(null);
    await signUp(name, email, password);
  };
  const logout = async () => {
    await logoutAuth();
    updateAppRouteUrl('login', true);
    setSelectedInventoryType(null);
    setHistoryItem(null);
    setHistoryType(null);
    setModal(null);
    setPendingTypeActivation(null);
    closeExport();
    setToast(null);
  };
  const changed = () => setRefreshKey((value) => value + 1);
  const navigate = useCallback((requestedPage: AppPage, replace = false) => {
    const nextPage = session && !isAppProfileReady(session)
      ? 'profile'
      : session
        ? pageForRole(requestedPage, session.role)
        : requestedPage;
    setPage(nextPage);
    setSelectedInventoryType(null);
    updateAppRouteUrl(nextPage, replace);
  }, [session]);
  const returnFromInventoryWorkflow = useCallback(() => {
    const destination = session && canAccessDashboard(session.role) ? 'dashboard' : 'inventory';
    navigate(destination, true);
  }, [navigate, session]);
  const openInventoryType = useCallback((inventoryTypeId: string, description: string) => {
    const nextInventoryType = { inventoryTypeId, description };
    setSelectedInventoryType(nextInventoryType);
    setPage('details');
    updateAppRouteUrl('details', false, nextInventoryType);
  }, []);
  const backToInventory = useCallback(() => {
    setSelectedInventoryType(null);
    setPage('inventory');
    updateAppRouteUrl('inventory', true);
  }, []);
  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    void savePreferences({ theme: nextTheme }).catch(() => undefined);
  };

  const save = async (payload: InventoryWritePayload, item: InventoryItem | null) => {
    if (!item) throw new Error('Use uma movimentação para incluir uma unidade no estoque.');
    await updateInventoryItem(item.uuid, payload);
    setModal(null);
    setHistoryItem(null);
    changed();
    setToast({ message: 'Unidade atualizada com sucesso.', tone: 'success' });
  };

  const saveInventoryTypeRequest = async (payload: InventoryTypeRequestDto, resubmissionId?: string) => {
    if (resubmissionId) await resubmitInventoryType(resubmissionId, payload);
    else await requestInventoryType(payload);
    changed();
    setToast({
      message: resubmissionId
        ? 'Tipo corrigido e reenviado para aprovação.'
        : session?.role === 'adm'
          ? 'Tipo criado como ativo.'
          : 'Solicitação de novo tipo enviada para aprovação.',
      tone: 'success',
    });
    returnFromInventoryWorkflow();
  };

  const reviewInventoryTypeRequest = async (type: InventoryTypeDto, action: 'approve' | 'reject') => {
    if (action === 'reject') {
      const note = window.prompt('Informe o motivo da rejeição do tipo:');
      if (note === null) return;
      if (!note.trim()) {
        setToast({ message: 'Informe o motivo da rejeição do tipo.', tone: 'error' });
        return;
      }
      await reviewInventoryType(type.id, action, note);
    } else {
      await reviewInventoryType(type.id, action);
    }
    changed();
    setToast({
      message: action === 'approve' ? 'Tipo aprovado e disponível para movimentações.' : 'Solicitação de tipo rejeitada.',
      tone: action === 'approve' ? 'success' : 'info',
    });
  };

  const toggleInventoryType = async (typeId: string, active: boolean) => {
    try {
      await setInventoryTypeActive(typeId, active);
      changed();
      setToast({
        message: active ? 'Tipo reativado.' : 'Tipo inativado. Os bens já cadastrados continuam visíveis.',
        tone: 'success',
      });
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'inventory_type_has_active_or_pending_items') {
        changed();
      }
      throw failure;
    }
  };

  const requestTypeActivation = (type: InventoryTypeDto, action: InventoryTypeActivationAction) => {
    setTypeActivationError('');
    setPendingTypeActivation({ type, action });
  };

  const closeTypeActivation = () => {
    if (typeActivationBusy) return;
    setPendingTypeActivation(null);
    setTypeActivationError('');
  };

  const confirmTypeActivation = async () => {
    if (!pendingTypeActivation) return;
    setTypeActivationBusy(true);
    setTypeActivationError('');
    try {
      if (pendingTypeActivation.action === 'approve') {
        await reviewInventoryType(pendingTypeActivation.type.id, 'approve');
        setToast({ message: 'Tipo aprovado e disponível para movimentações.', tone: 'success' });
      } else {
        await setInventoryTypeActive(pendingTypeActivation.type.id, true);
        setToast({ message: 'Tipo reativado.', tone: 'success' });
      }
      changed();
      setPendingTypeActivation(null);
    } catch (failure) {
      setTypeActivationError(errorText(failure));
      reportError(failure);
    } finally {
      setTypeActivationBusy(false);
    }
  };

  const saveInventoryMovement = async (payload: InventoryMovementRequestDto) => {
    await createInventoryMovement(payload);
    setHistoryItem(null);
    changed();
    setToast({
      message: session?.role === 'almoxarife'
        ? 'Bem cadastrado e enviado para aprovação.'
        : 'Bem cadastrado como ativo.',
      tone: 'success',
    });
    returnFromInventoryWorkflow();
  };

  const requestInventoryWriteOffFromPage = async (itemId: string, note: string) => {
    const request = await requestInventoryWriteOff(itemId, note);
    changed();
    setToast({
      message: request.status === 'approved'
        ? 'Baixa efetivada. O bem foi marcado como fora de uso.'
        : 'Solicitação de baixa enviada para aprovação.',
      tone: request.status === 'approved' ? 'success' : 'info',
    });
    returnFromInventoryWorkflow();
  };

  const reviewInventoryItemRequest = async (item: InventoryItem, action: 'approve' | 'reject') => {
    if (action === 'reject') {
      const note = window.prompt('Informe o motivo da rejeição do bem:');
      if (note === null) return;
      if (!note.trim()) {
        setToast({ message: 'Informe o motivo da rejeição do bem.', tone: 'error' });
        return;
      }
      await reviewInventoryItem(item.uuid, action, note);
    } else {
      await reviewInventoryItem(item.uuid, action);
    }
    changed();
    setToast({
      message: action === 'approve' ? 'Bem aprovado e incluído no estoque.' : 'Cadastro do bem rejeitado.',
      tone: action === 'approve' ? 'success' : 'info',
    });
  };

  const reviewWriteOffRequest = async (
    request: InventoryWriteOffRequestDto,
    action: 'approve' | 'reject',
  ) => {
    if (action === 'reject') {
      const note = window.prompt('Informe o motivo da rejeição da baixa:');
      if (note === null) return;
      if (!note.trim()) {
        setToast({ message: 'Informe o motivo da rejeição da baixa.', tone: 'error' });
        return;
      }
      await reviewInventoryWriteOffRequest(request.id, action, note);
    } else {
      await reviewInventoryWriteOffRequest(request.id, action);
    }
    changed();
    setToast({
      message: action === 'approve'
        ? 'Baixa aprovada. O bem foi marcado como baixado e fora de uso.'
        : 'Solicitação de baixa rejeitada; o estado do bem foi mantido.',
      tone: action === 'approve' ? 'success' : 'info',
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
      if (isAppProfileReady(updatedProfile)) {
        const destination = canAccessDashboard(updatedProfile.role) ? 'dashboard' : 'inventory';
        setPage(destination);
        setSelectedInventoryType(null);
        updateAppRouteUrl(destination, true);
      }
      setToast({ message: 'Seus dados foram atualizados.', tone: 'success' });
    } finally {
      setProfileSaving(false);
    }
  };

  const saveManagedUserRole = useCallback(async (email: string, role: UserRole) => {
    try {
      const updatedUser = await updateManagedUserRoleApi({ email, role });
      setManagedUsers((current) => current.map((user) => (
        user.email.trim().toLowerCase() === updatedUser.email.trim().toLowerCase() ? updatedUser : user
      )));
      setToast({ message: `Perfil de ${updatedUser.name} atualizado.`, tone: 'success' });
    } catch (failure) {
      handleApiError(failure);
      throw failure;
    }
  }, [handleApiError]);

  if (!authReady) {
    return <>
      <main className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">Verificando sessão…</main>
      <ToastViewport toast={toast} onDismiss={dismissToast} />
    </>;
  }

  if (!session) {
    return <>
      <LoginScreen onLogin={handleLogin} onSignUp={handleSignUp} busy={authBusy} />
      <ToastViewport toast={toast} onDismiss={dismissToast} />
    </>;
  }

  return <>
    <InventoryShell
      user={session}
      page={currentPage === 'details' ? 'inventory' : currentPage}
      onNavigate={navigate}
      onLogout={() => { void logout(); }}
      onExportAll={() => { void prepareExport(); }}
      theme={theme}
      onToggleTheme={toggleTheme}
    >
      {currentPage === 'dashboard'
        ? <Dashboard
            user={session}
            refreshKey={refreshKey}
            onApiError={reportError}
            preferences={preferences}
            savePreferences={savePreferences}
            pendingTypes={pendingInventoryTypes}
            openHistory={(item) => { setHistoryType(null); setHistoryItem(item); }}
            approveType={(type) => requestTypeActivation(type, 'approve')}
            rejectType={(type) => { void reviewInventoryTypeRequest(type, 'reject').catch(reportError); }}
            approveItem={(item) => { void reviewInventoryItemRequest(item, 'approve'); }}
            rejectItem={(item) => { void reviewInventoryItemRequest(item, 'reject'); }}
            approveWriteOff={(request) => { void reviewWriteOffRequest(request, 'approve'); }}
            rejectWriteOff={(request) => { void reviewWriteOffRequest(request, 'reject'); }}
          />
        : currentPage === 'users'
          ? <UserManagementPage
              users={managedUsers}
              currentUserEmail={session.email}
              loading={managedUsersLoading}
              error={managedUsersError}
              onRetry={() => setRefreshKey((value) => value + 1)}
              onUpdateRole={saveManagedUserRole}
            />
        : currentPage === 'profile'
          ? <ProfilePage user={session} saving={profileSaving} onSave={saveProfile} onApiError={reportError} />
          : currentPage === 'inventory/types/new'
            ? <InventoryTypeRequestPage
                role={session.role}
                onCancel={returnFromInventoryWorkflow}
                onRequest={saveInventoryTypeRequest}
                requestHistory={myInventoryTypeRequests}
                requestHistoryLoading={requestHistoryLoading}
                requestHistoryError={requestHistoryError}
                onRefreshRequestHistory={() => setRefreshKey((value) => value + 1)}
                onApiError={reportError}
                onToast={showToast}
              />
            : currentPage === 'inventory/movements/new'
              ? <InventoryMovementPage
                  role={session.role}
                  onCancel={returnFromInventoryWorkflow}
                  save={saveInventoryMovement}
                  requestWriteOff={requestInventoryWriteOffFromPage}
                  onApiError={reportError}
                  onToast={showToast}
                />
          : <InventoryPage
            user={session}
            preferences={preferences}
            savePreferences={savePreferences}
            refreshKey={refreshKey}
            onError={reportError}
            openHistory={(item) => { setHistoryType(null); setHistoryItem(item); }}
            edit={(item) => setModal({ mode: 'edit', item })}
            toggleInventoryType={(typeId, active) => { void toggleInventoryType(typeId, active).catch(reportError); }}
            requestTypeActivation={requestTypeActivation}
            openInventoryTypeHistory={(type) => { setHistoryItem(null); setHistoryType(type); }}
            selectedInventoryTypeId={selectedInventoryType?.inventoryTypeId ?? null}
            selectedInventoryTypeName={selectedInventoryType?.description || null}
            openInventoryType={openInventoryType}
            backToInventory={backToInventory}
          />}
    </InventoryShell>
    <HistoryDrawer
      item={historyItem}
      entries={history}
      loading={historyLoading}
      error={historyError}
      type={historyType}
      typeEntries={typeHistory}
      typeHistoryLoading={typeHistoryLoading}
      typeHistoryError={typeHistoryError}
      close={() => { setHistoryItem(null); setHistoryType(null); }}
    />
    {pendingTypeActivation && (
      <InventoryTypeActivationDialog
        type={pendingTypeActivation.type}
        action={pendingTypeActivation.action}
        busy={typeActivationBusy}
        error={typeActivationError}
        onClose={closeTypeActivation}
        onConfirm={() => { void confirmTypeActivation(); }}
      />
    )}
    {modal?.mode === 'edit' && <ItemModal
      key={modal.item.uuid}
      item={modal.item}
      role={session.role}
      close={() => setModal(null)}
      save={save}
      onApiError={reportError}
      onToast={showToast}
    />}
    {exportLoading && <div role="status" className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-950 px-4 py-3 text-sm text-white shadow-xl">Preparando o arquivo para download…</div>}
    {exportItems && <ExportModal count={exportItems.length} close={closeExport} exportAs={exportAll} />}
    <ToastViewport toast={toast} onDismiss={dismissToast} />
  </>;
}

export default App;
