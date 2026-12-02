import { useCallback, useState } from 'react';
import { Icon, IconButton } from '../library';
import { BrandLogo } from '../components/BrandLogo';
import type { AppPage } from '../types/app';
import { canAccessDashboard, canCreateItems, getRoleLabel } from '../utils/inventory';
import { SideNav } from './SideNav';
import type { InventoryShellProps, PageDetails } from './InventoryShell.types';

const pageDetails: Record<AppPage, PageDetails> = {
  dashboard: {
    label: 'Resumo do inventário',
    description: 'Acompanhe os bens cadastrados e as pendências.',
  },
  inventory: {
    label: 'Inventário de bens',
    description: 'Consulte os bens e atualize suas informações.',
  },
  details: {
    label: 'Inventário de bens',
    description: 'Consulte os bens deste tipo e suas informações.',
  },
  users: {
    label: 'Usuários',
    description: 'Gerencie os perfis de acesso das contas autorizadas.',
  },
  profile: {
    label: 'Meu perfil',
    description: 'Atualize seus dados de identificação e contato.',
  },
  'inventory/types/new': {
    label: 'Solicitar novo tipo de bem',
    description: 'Peça o cadastro de um tipo para uso no estoque.',
  },
  'inventory/movements/new': {
    label: 'Movimentação de estoque',
    description: 'Registre entrada ou baixa de uma unidade.',
  },
};

const navigation = [
  { id: 'dashboard', href: '#/dashboard', icon: 'dashboard', label: 'Resumo' },
  { id: 'inventory', href: '#/inventory', icon: 'archive', label: 'Inventário' },
  { id: 'profile', href: '#/profile', icon: 'user', label: 'Meu perfil' },
] as const;

const userManagementNavigation = {
  id: 'users',
  href: '#/users',
  icon: 'users',
  label: 'Usuários',
} as const;

const inventoryActionNavigation = [
  { id: 'inventory/types/new', href: '#/inventory/types/new', icon: 'plus', label: 'Novo tipo' },
  { id: 'inventory/movements/new', href: '#/inventory/movements/new', icon: 'truck', label: 'Movimentar inventário' },
] as const;

export function InventoryShell({ user, page, onNavigate, onLogout, onExportAll, theme, onToggleTheme, children }: InventoryShellProps) {
  const [sideNavVisible, setSideNavVisible] = useState(false);
  const [sideNavClosing, setSideNavClosing] = useState(false);
  const homePage: AppPage = canAccessDashboard(user.role) ? 'dashboard' : 'inventory';

  const closeSideNav = useCallback(() => {
    setSideNavClosing(true);
  }, []);

  const finishClosingSideNav = useCallback(() => {
    setSideNavVisible(false);
    setSideNavClosing(false);
  }, []);

  const toggleSideNav = () => {
    if (sideNavVisible && !sideNavClosing) {
      closeSideNav();
      return;
    }

    setSideNavClosing(false);
    setSideNavVisible(true);
  };

  const handleNavigate = (nextPage: AppPage) => {
    onNavigate(nextPage);
    if (sideNavVisible) {
      closeSideNav();
    }
  };

  const visibleNavigation = [
    ...(canAccessDashboard(user.role) ? [navigation[0]] : []),
    navigation[1],
    ...(user.role === 'adm' ? [userManagementNavigation] : []),
    ...(canCreateItems(user.role) ? inventoryActionNavigation : []),
    navigation[2],
  ];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-slate-800 bg-slate-950 text-slate-100 shadow-lg shadow-slate-950/20">
        <div className="relative mx-auto flex h-full w-full items-center px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-2">
            <IconButton
              label={sideNavVisible && !sideNavClosing ? 'Fechar navegação' : 'Abrir navegação'}
              aria-controls="inventory-side-navigation"
              aria-expanded={sideNavVisible && !sideNavClosing}
              onClick={toggleSideNav}
              className="border-transparent text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <Icon name={sideNavVisible && !sideNavClosing ? 'close' : 'menu'} className="h-5 w-5" />
            </IconButton>
            <button
              type="button"
              aria-label={homePage === 'dashboard' ? 'Ir para o resumo' : 'Ir para o inventário'}
              onClick={() => handleNavigate(homePage)}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:hidden"
            >
              <BrandLogo className="h-10 w-10" />
            </button>
            <button
              type="button"
              aria-label={homePage === 'dashboard' ? 'Ir para o resumo' : 'Ir para o inventário'}
              onClick={() => handleNavigate(homePage)}
              className="hidden items-center gap-3 rounded-lg text-left hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:flex"
            >
              <BrandLogo className="h-9 w-9" />
              <div>
                <p className="text-xs font-bold tracking-[0.18em] text-white">CBM SP</p>
                <p className="text-[10px] text-slate-500">Gestão patrimonial</p>
              </div>
            </button>
          </div>

          <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-2 sm:flex">
            <span className="font-semibold tracking-tight text-white">{pageDetails[page].label}</span>
          </div>

          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-white">{user.name}</p>
              <p className="text-[10px] text-slate-500">{getRoleLabel(user.role)}</p>
            </div>
            <IconButton
              label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              onClick={onToggleTheme}
              className="border-transparent text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} className="h-4 w-4" />
            </IconButton>
          </div>
        </div>
      </header>

      <div aria-hidden="true" className="h-16 shrink-0" />
      <main id="main-content" tabIndex={-1} className="min-h-[calc(100vh-4rem)] px-4 py-6 outline-none sm:px-6 lg:px-10 lg:py-9">
        {children}
      </main>

      <SideNav
        isClosing={sideNavClosing}
        isVisible={sideNavVisible}
        navigation={visibleNavigation}
        navigationLabel="Navegação principal"
        user={user}
        onClose={closeSideNav}
        onClosed={finishClosingSideNav}
        onLogout={onLogout}
        onExportAll={onExportAll}
        onNavigate={handleNavigate}
        page={page}
      />
    </div>
  );
}
