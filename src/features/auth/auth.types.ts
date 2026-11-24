import type { ApiAppUserDto as AppUser } from '../../services/api/dto';

export interface AuthMessageDetails {
  text: string;
  tone: 'error' | 'info';
}

export type AuthMessage = AuthMessageDetails | null;

export interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  message: AuthMessage;
  busy: boolean;
}

export interface AuthErrorShape {
  status?: number;
}

export interface AuthState {
  session: AppUser | null;
  authReady: boolean;
  authBusy: boolean;
  authMessage: AuthMessage;
  login: (email: string, password: string) => Promise<boolean>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  updateSessionProfile: (profile: AppUser) => void;
  logout: () => Promise<void>;
  invalidateSession: (message: string) => boolean;
}
