import type { ApiAppUserDto as AppUser, InventoryItemDto as InventoryItem } from '../services/api/dto';
import type { ItemState, ItemStatus, OperationalStatus, UserRole } from '../types/domain';
import {
  operationalStatusLabels,
  roleLabels,
  stateLabels,
  statusLabels,
} from '../types/domain';

export const currencyFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

export const formatCurrency = (value: number) => currencyFormatter.format(value);

export const formatQuantity = (value: number) =>
  new Intl.NumberFormat('pt-BR').format(value);

export const visibleItemsForRole = (
  items: InventoryItem[],
  role: UserRole,
) => {
  if (role === 'reader') {
    return items.filter((item) => item.status === 'active');
  }

  if (role === 'almoxarife') {
    return items.filter((item) => item.status !== 'deactivated' && item.status !== 'rejected');
  }

  return items;
};

export const canCreateItems = (role: UserRole) =>
  role === 'almoxarife' || role === 'adm';

export const canEditItem = (role: UserRole) =>
  role === 'almoxarife' || role === 'adm';

export const canEditAdministrativeFields = (role: UserRole) => role === 'adm';

export const canAccessDashboard = (role: UserRole) => role !== 'reader';

export const getRoleLabel = (role: UserRole) => roleLabels[role];

export const getStatusLabel = (status: ItemStatus) => statusLabels[status];

export const getStateLabel = (state: ItemState) => stateLabels[state];

export const getOperationalStatusLabel = (status: OperationalStatus) => operationalStatusLabels[status];

export const getInitials = (user: AppUser) =>
  user.name
    .split(' ')
    .slice(0, 2)
    .map((name) => name[0])
    .join('')
    .toUpperCase();

export const getTypeLabel = (type: string) => {
  const labels: Record<string, string> = {
    viatura: 'Viatura',
    mangueira: 'Mangueira',
    resgate: 'Resgate',
    epi: 'EPI',
    ferramenta: 'Ferramenta',
    comunicacao: 'Comunicação',
    infraestrutura: 'Infraestrutura',
  };

  return labels[type] ?? type;
};

export const getTypeIcon = (type: string) => {
  const icons: Record<string, string> = {
    viatura: 'VTR',
    mangueira: 'MG',
    resgate: 'RS',
    epi: 'EP',
    ferramenta: 'FR',
    comunicacao: 'CM',
    infraestrutura: 'IF',
  };

  return icons[type] ?? 'IT';
};
