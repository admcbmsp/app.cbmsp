import type { ReactNode } from 'react';
import type { ThemeMode } from '../theme/theme';
import type { ApiAppUserDto as AppUser } from '../services/api/dto';
import type { AppPage } from '../types/app';

export interface InventoryShellProps {
  user: AppUser;
  page: AppPage;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
  onExportAll: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  children: ReactNode;
}

export interface PageDetails {
  label: string;
  description: string;
}
