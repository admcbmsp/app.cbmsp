import type { DashboardCardDefinition } from './dashboard.types';
import type { DashboardCardId } from '../../services/api/dto';

export const defaultDashboardCards: DashboardCardId[] = [
  'active-items',
  'pending-type-count',
  'pending-types',
  'items-by-type',
  'recent-items',
];

export const dashboardCardDefinitions: DashboardCardDefinition[] = [
  { id: 'active-items', label: 'Bens ativos' },
  { id: 'pending-type-count', label: 'Indicador de pendências' },
  { id: 'pending-types', label: 'Fila de aprovações e solicitações' },
  { id: 'items-by-type', label: 'Bens por tipo' },
  { id: 'recent-items', label: 'Bens atualizados recentemente' },
];

export const maximumSavedDashboardViews = 20;
export const maximumDashboardEbFilters = 20;
