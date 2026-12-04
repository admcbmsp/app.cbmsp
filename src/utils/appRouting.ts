import type { AppPage } from '../types/app';
import { inventoryTypeStatuses } from '../types/domain';
import type { InventoryTypeStatus } from '../types/domain';

export type AppRoute = AppPage | 'login';

export interface AppRouteDetails {
  inventoryTypeId: string | null;
  description: string;
}

const routablePages: AppRoute[] = [
  'login',
  'dashboard',
  'inventory',
  'details',
  'users',
  'profile',
  'inventory/types/new',
  'inventory/movements/new',
];

const hashParts = (hash: string) => {
  const [rawPath = '', rawQuery = ''] = hash.replace(/^#/, '').split('?');
  return {
    routeName: rawPath.replace(/^\/+|\/+$/g, ''),
    params: new URLSearchParams(rawQuery),
  };
};

export const getAppRouteDetails = (hash: string): AppRouteDetails | null => {
  const { params } = hashParts(hash);
  const inventoryTypeId = params.get('inventoryTypeId')?.trim()
    || params.get('catalogRecordId')?.trim()
    || null;
  return inventoryTypeId ? { inventoryTypeId, description: '' } : null;
};

export const getAppRouteStatus = (hash: string): InventoryTypeStatus | null => {
  const { params } = hashParts(hash);
  const status = params.get('status');
  return status && inventoryTypeStatuses.includes(status as InventoryTypeStatus) ? status as InventoryTypeStatus : null;
};

export const isValidAppRouteHash = (hash: string) => {
  const { routeName } = hashParts(hash);
  return routablePages.includes(routeName as AppRoute);
};

export const parseAppRoute = (hash: string): AppRoute => {
  const { routeName } = hashParts(hash);
  if (!routablePages.includes(routeName as AppRoute)) return 'dashboard';
  if (routeName === 'details' && !getAppRouteDetails(hash)) return 'inventory';
  return routeName as AppRoute;
};

export const getAppRouteHash = (
  route: AppRoute,
  details?: AppRouteDetails | null,
  inventoryStatus?: InventoryTypeStatus | null,
) => {
  const routePage: AppRoute = route === 'details' && !details?.inventoryTypeId ? 'inventory' : route;
  const params = new URLSearchParams();

  if (routePage === 'details' && details?.inventoryTypeId) {
    params.set('inventoryTypeId', details.inventoryTypeId);
  }

  if (routePage === 'inventory' || routePage === 'details') {
    const { params: currentParams } = hashParts(window.location.hash);
    const unit = currentParams.get('unit');
    if (unit) params.set('unit', unit);
    const status = inventoryStatus === undefined ? currentParams.get('status') : inventoryStatus;
    if (status && inventoryTypeStatuses.includes(status as InventoryTypeStatus)) params.set('status', status);
  }

  const query = params.toString();
  return `#/${routePage}${query ? `?${query}` : ''}`;
};

export const updateAppRouteUrl = (
  route: AppRoute,
  replace = false,
  details?: AppRouteDetails | null,
  inventoryStatus?: InventoryTypeStatus | null,
) => {
  const nextHash = getAppRouteHash(route, details, inventoryStatus);
  if (window.location.hash === nextHash) return;

  if (replace) {
    window.history.replaceState(window.history.state, '', nextHash);
  } else {
    window.history.pushState(window.history.state, '', nextHash);
  }
};
