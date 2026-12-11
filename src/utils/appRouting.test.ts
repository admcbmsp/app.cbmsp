import { getAppRouteDetails, getAppRouteHash, getAppRouteStatus, isValidAppRouteHash, parseAppRoute } from './appRouting';

beforeEach(() => {
  window.location.hash = '';
});

test.each(['dashboard', 'inventory', 'users', 'profile'] as const)('parses the %s route', (page) => {
  expect(parseAppRoute(`#/${page}`)).toBe(page);
  expect(isValidAppRouteHash(`#/${page}`)).toBe(true);
});

test('parses inventory details from the inventory type id', () => {
  const hash = '#/details?inventoryTypeId=type-1';

  expect(getAppRouteDetails(hash)).toEqual({ inventoryTypeId: 'type-1', description: '' });
  expect(parseAppRoute(hash)).toBe('details');
});

test('accepts the catalog record id alias and rejects details routes without an id', () => {
  expect(getAppRouteDetails('#/details?catalogRecordId=type-2')).toEqual({
    inventoryTypeId: 'type-2',
    description: '',
  });
  expect(parseAppRoute('#/details')).toBe('inventory');
  expect(isValidAppRouteHash('#/details')).toBe(true);
});

test('preserves the current unit and a valid inventory status when building inventory routes', () => {
  window.location.hash = '#/inventory?unit=sgb-1&status=rejected';

  expect(getAppRouteHash('inventory')).toBe('#/inventory?unit=sgb-1&status=rejected');
  expect(getAppRouteHash('details', { inventoryTypeId: 'type-3', description: '' })).toBe(
    '#/details?inventoryTypeId=type-3&unit=sgb-1&status=rejected',
  );
  expect(getAppRouteStatus(window.location.hash)).toBe('rejected');
});

test('allows an explicit status reset and falls back from unknown routes to the dashboard', () => {
  window.location.hash = '#/inventory?unit=sgb-1&status=rejected';

  expect(getAppRouteHash('inventory', null, null)).toBe('#/inventory?unit=sgb-1');
  expect(parseAppRoute('#/unknown')).toBe('dashboard');
  expect(isValidAppRouteHash('#/unknown')).toBe(false);
});
