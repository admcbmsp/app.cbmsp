import { act, renderHook, waitFor } from '@testing-library/react';
import * as api from '../../services/api';
import type { ApiAppUserDto } from '../../services/api/dto';
import { getSupabaseClient } from '../../services/supabase';
import { useAuth } from './useAuth';

const mockAuth = {
  getSession: jest.fn(),
  onAuthStateChange: jest.fn(),
  signInWithPassword: jest.fn(),
  signUp: jest.fn(),
  signOut: jest.fn(),
};

jest.mock('../../services/api', () => ({
  ACCESS_RESTRICTION_MESSAGE: 'Cadastro restrito.',
  ApiError: class ApiError extends Error {
    status: number;

    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  },
  getAppProfile: jest.fn(),
}));

jest.mock('../../services/supabase', () => ({
  isSupabaseConfigured: true,
  getSupabaseClient: jest.fn(),
}));

const apiMocks = api as jest.Mocked<typeof api>;
const mockGetSupabaseClient = getSupabaseClient as jest.MockedFunction<typeof getSupabaseClient>;

const profile: ApiAppUserDto = {
  id: 'user-1',
  name: 'Mariana Costa',
  email: 'mariana@example.test',
  role: 'reader',
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  mockAuth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: jest.fn() } } });
  mockAuth.signInWithPassword.mockResolvedValue({
    data: { session: { access_token: 'access-token' } },
    error: null,
  });
  mockAuth.signUp.mockResolvedValue({
    data: { session: { access_token: 'access-token' } },
    error: null,
  });
  mockAuth.signOut.mockResolvedValue({ error: null });
  mockGetSupabaseClient.mockReturnValue({ auth: mockAuth } as unknown as ReturnType<typeof getSupabaseClient>);
  apiMocks.getAppProfile.mockResolvedValue(profile);
});

test('marks authentication ready when there is no stored session', async () => {
  const { result } = renderHook(() => useAuth());

  await waitFor(() => expect(result.current.authReady).toBe(true));

  expect(result.current.session).toBeNull();
  expect(result.current.authMessage).toBeNull();
  expect(apiMocks.getAppProfile).not.toHaveBeenCalled();
});

test('restores the application profile from the stored Supabase session', async () => {
  mockAuth.getSession.mockResolvedValue({
    data: { session: { access_token: 'restored-token' } },
    error: null,
  });
  const { result } = renderHook(() => useAuth());

  await waitFor(() => expect(result.current.session).toEqual(profile));

  expect(apiMocks.getAppProfile).toHaveBeenCalledWith('restored-token');
  expect(result.current.authReady).toBe(true);
});

test('logs in with Supabase credentials and loads the backend profile', async () => {
  const { result } = renderHook(() => useAuth());
  await waitFor(() => expect(result.current.authReady).toBe(true));

  let succeeded = false;
  await act(async () => {
    succeeded = await result.current.login('mariana@example.test', 'secure-password');
  });

  expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: 'mariana@example.test', password: 'secure-password' });
  expect(apiMocks.getAppProfile).toHaveBeenCalledWith('access-token');
  expect(succeeded).toBe(true);
  expect(result.current.session).toEqual(profile);
  expect(result.current.authBusy).toBe(false);
  expect(result.current.authMessage).toBeNull();
});

test('surfaces Supabase login failures and resets the busy state', async () => {
  mockAuth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: new Error('Invalid credentials') });
  const { result } = renderHook(() => useAuth());
  await waitFor(() => expect(result.current.authReady).toBe(true));

  let succeeded = true;
  await act(async () => {
    succeeded = await result.current.login('mariana@example.test', 'wrong-password');
  });

  expect(succeeded).toBe(false);
  expect(result.current.session).toBeNull();
  expect(result.current.authMessage?.tone).toBe('error');
  expect(result.current.authMessage?.text).toMatch(/n.o foi poss.vel entrar/i);
  expect(result.current.authBusy).toBe(false);
  expect(apiMocks.getAppProfile).not.toHaveBeenCalled();
});

test('signs out when the backend rejects the authenticated profile', async () => {
  apiMocks.getAppProfile.mockRejectedValue(new api.ApiError(403, 'Acesso negado.'));
  const { result } = renderHook(() => useAuth());
  await waitFor(() => expect(result.current.authReady).toBe(true));

  let succeeded = true;
  await act(async () => {
    succeeded = await result.current.login('mariana@example.test', 'secure-password');
  });

  expect(succeeded).toBe(false);
  expect(result.current.session).toBeNull();
  expect(result.current.authMessage).toEqual({ text: 'Acesso negado.', tone: 'error' });
  expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
});

test('keeps a pending signup out of the app until Supabase creates a session', async () => {
  mockAuth.signUp.mockResolvedValue({ data: { session: null }, error: null });
  const { result } = renderHook(() => useAuth());
  await waitFor(() => expect(result.current.authReady).toBe(true));

  let succeeded = true;
  await act(async () => {
    succeeded = await result.current.signUp('Mariana Costa', 'mariana@example.test', 'secure-password');
  });

  expect(mockAuth.signUp).toHaveBeenCalledWith({
    email: 'mariana@example.test',
    password: 'secure-password',
    options: { data: { full_name: 'Mariana Costa' } },
  });
  expect(succeeded).toBe(false);
  expect(result.current.session).toBeNull();
  expect(result.current.authMessage?.tone).toBe('info');
  expect(result.current.authMessage?.text).toMatch(/confirme seu e-mail/i);
  expect(apiMocks.getAppProfile).not.toHaveBeenCalled();
});

test('updates a matching session profile and clears session state on logout', async () => {
  mockAuth.getSession.mockResolvedValue({ data: { session: { access_token: 'restored-token' } }, error: null });
  const { result } = renderHook(() => useAuth());
  await waitFor(() => expect(result.current.session).toEqual(profile));

  const updatedProfile = { ...profile, name: 'Maria Silva' };
  act(() => result.current.updateSessionProfile(updatedProfile));
  expect(result.current.session).toEqual(updatedProfile);

  await act(async () => result.current.logout());
  expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  expect(result.current.session).toBeNull();
  expect(result.current.authMessage).toBeNull();
});
