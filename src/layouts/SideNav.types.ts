import type { IconName } from '../library';
import type { ApiAppUserDto as AppUser } from '../services/api/dto';
import type { AppPage } from '../types/app';

export interface NavigationItem {
  id: AppPage;
  href: `#/${AppPage}`;
  icon: IconName;
  label: string;
}

export interface SideNavProps {
  isClosing: boolean;
  isVisible: boolean;
  navigation: ReadonlyArray<NavigationItem>;
  navigationLabel: string;
  user: AppUser;
  onClose: () => void;
  onClosed: () => void;
  onExportAll: () => void;
  onLogout: () => void;
  onNavigate: (page: AppPage) => void;
  page: AppPage;
}
