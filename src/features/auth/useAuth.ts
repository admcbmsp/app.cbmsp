import { useCallback, useEffect, useState } from 'react';
import { ACCESS_RESTRICTION_MESSAGE, ApiError, getAppProfile } from '../../services/api';
import type { ApiAppUserDto as AppUser } from '../../services/api/dto';
import { getSupabaseClient, isSupabaseConfigured } from '../../services/supabase';
import { errorText } from '../shared/display';
import type { AuthErrorShape, AuthMessage, AuthState } from './auth.types';

const getAuthErrorMessage = (error: unknown, action: 'login' | 'signup') => {
  if (error instanceof ApiError) return error.message;
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  if (/invalid login credentials|invalid credentials/.test(message)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/.test(message)) return 'Confirme seu e-mail antes de entrar.';
  if (/already registered|already exists|user already/.test(message)) return 'Já existe uma conta com este e-mail. Tente entrar.';
  if (/password.*(weak|short|at least)|at least.*password/.test(message)) return 'Escolha uma senha mais segura e tente novamente.';
  if (/failed to fetch|network|connection/.test(message)) return 'Não foi possível conectar ao sistema. Tente novamente em instantes.';
  return action === 'login'
    ? 'Não foi possível entrar. Confira o e-mail e a senha e tente novamente.'
    : 'Não foi possível criar a conta. Confira os dados e tente novamente.';
};

export function useAuth(): AuthState {
  const [session, setSession] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState<AuthMessage>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthReady(true);
      return;
    }

    const client = getSupabaseClient();
    let active = true;
    let requestId = 0;

    const resolveSession = async (token?: string) => {
      const currentRequest = ++requestId;
      if (!token) {
        if (active) {
          setSession(null);
          setAuthReady(true);
        }
        return;
      }

      if (active) setAuthReady(false);
      try {
        const profile = await getAppProfile(token);
        if (active && currentRequest === requestId) {
          setSession(profile);
          setAuthMessage(null);
          setAuthReady(true);
        }
      } catch (error) {
        if (!active || currentRequest !== requestId) return;
        setSession(null);
        setAuthMessage({ text: errorText(error), tone: 'error' });
        setAuthReady(true);
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          await client.auth.signOut();
        }
      }
    };

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, authSession) => {
      window.setTimeout(() => {
        if (active) void resolveSession(authSession?.access_token);
      }, 0);
    });

    void client.auth.getSession().then(({ data, error }) => {
      if (error) {
        if (active) {
          setAuthMessage({ text: 'Não foi possível recuperar sua sessão. Entre novamente.', tone: 'error' });
          setAuthReady(true);
        }
      } else if (active) {
        void resolveSession(data.session?.access_token);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      const { data, error } = await getSupabaseClient().auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.session) throw new Error('Não foi possível iniciar a sessão. Confira suas credenciais.');
      setSession(await getAppProfile(data.session.access_token));
      return true;
    } catch (error) {
      setAuthMessage({
        text: getAuthErrorMessage(error, 'login'),
        tone: 'error',
      });
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        await getSupabaseClient().auth.signOut();
      }
      return false;
    } finally {
      setAuthBusy(false);
      setAuthReady(true);
    }
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setAuthBusy(true);
    setAuthMessage(null);
    try {
      const { data, error } = await getSupabaseClient().auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });
      if (error) throw error;
      if (!data.session) {
        setAuthMessage({
          text: 'Cadastro iniciado. Confirme seu e-mail para concluir. O acesso só é liberado para e-mails autorizados pelo administrador.',
          tone: 'info',
        });
        return false;
      }

      setSession(await getAppProfile(data.session.access_token));
      return true;
    } catch (error) {
      const authStatus = error && typeof error === 'object' ? (error as AuthErrorShape).status : undefined;
      const authMessageText = error instanceof Error ? error.message.toLowerCase() : '';
      const restricted = (error instanceof ApiError && error.status === 403)
        || authStatus === 403
        || /not authorized|not allowlisted|not allowed|restricted|authorized email/.test(authMessageText);
      setAuthMessage({
        text: restricted ? ACCESS_RESTRICTION_MESSAGE : getAuthErrorMessage(error, 'signup'),
        tone: 'error',
      });
      if (restricted) await getSupabaseClient().auth.signOut();
      return false;
    } finally {
      setAuthBusy(false);
      setAuthReady(true);
    }
  }, []);

  const logout = useCallback(async () => {
    if (isSupabaseConfigured) await getSupabaseClient().auth.signOut();
    setSession(null);
    setAuthMessage(null);
  }, []);

  const invalidateSession = useCallback((message: string) => {
    if (!isSupabaseConfigured) return false;
    setSession(null);
    setAuthMessage({ text: message, tone: 'error' });
    void getSupabaseClient().auth.signOut();
    return true;
  }, []);

  const updateSessionProfile = useCallback((profile: AppUser) => {
    setSession((current) => current?.id === profile.id ? profile : current);
  }, []);

  return { session, authReady, authBusy, authMessage, login, signUp, updateSessionProfile, logout, invalidateSession };
}
