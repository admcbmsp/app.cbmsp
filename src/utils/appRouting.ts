import type { AppPage } from '../types/app';

export type AppRoute = AppPage | 'login';

const routablePages: AppRoute[] = ['login', 'dashboard', 'inventory', 'profile'];

const routeNameFromHash = (hash: string) => {
  const [rawPath = ''] = hash.replace(/^#/, '').split('?');
  return rawPath.replace(/^\/+|\/+$/g, '');
};

export const isValidAppRouteHash = (hash: string) =>
  routablePages.includes(routeNameFromHash(hash) as AppRoute);

export const parseAppRoute = (hash: string): AppRoute => {
  const routeName = routeNameFromHash(hash);
  return routablePages.includes(routeName as AppRoute)
    ? routeName as AppRoute
    : 'dashboard';
};

export const getAppRouteHash = (route: AppRoute) => '#/'.concat(route);

export const updateAppRouteUrl = (route: AppRoute, replace = false) => {
  const nextHash = getAppRouteHash(route);
  if (window.location.hash === nextHash) return;

  if (replace) {
    window.history.replaceState(window.history.state, '', nextHash);
  } else {
    window.history.pushState(window.history.state, '', nextHash);
  }
};
