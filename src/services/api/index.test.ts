import { getSupabaseClient } from '../supabase';
import {
  ACCESS_RESTRICTION_MESSAGE,
  ApiError,
  createInventoryItem,
  getAppProfile,
  listAllHistory,
  listAllInventory,
  listAllInventoryLocationEntities,
  listCatalog,
  listInventory,
  listInventoryLocationEntities,
  patchUserPreferences,
  reviewInventoryItem,
  searchProfileUnits,
  updateInventoryItem,
  updateMyProfile,
} from './index';

jest.mock('../supabase', () => ({
  getSupabaseClient: jest.fn(),
}));

const mockFetch = jest.fn();
const mockGetSession = jest.fn();
const mockGetSupabaseClient = getSupabaseClient as jest.MockedFunction<typeof getSupabaseClient>;
const originalFetch = global.fetch;

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: jest.fn().mockResolvedValue(body),
  } as unknown as Response;
}

function pagedResponse(items: unknown[], page: number, totalPages: number): Response {
  return jsonResponse({
    items,
    page,
    size: 100,
    totalItems: items.length,
    totalPages,
  });
}

async function captureError<TValue>(promise: Promise<TValue>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }

  throw new Error('Expected the request to reject.');
}

function requestUrl(callIndex = 0): URL {
  return new URL(String(mockFetch.mock.calls[callIndex][0]));
}

function requestInit(callIndex = 0): RequestInit {
  return mockFetch.mock.calls[callIndex][1] as RequestInit;
}

beforeEach(() => {
  mockFetch.mockReset();
  mockGetSession.mockReset();
  mockGetSession.mockResolvedValue({
    data: { session: { access_token: 'session-access-token' } },
    error: null,
  });
  mockGetSupabaseClient.mockReturnValue({
    auth: { getSession: mockGetSession },
  } as unknown as ReturnType<typeof getSupabaseClient>);
  global.fetch = mockFetch as unknown as typeof fetch;
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe('API request authentication and headers', () => {
  test('uses the current Supabase access token and JSON headers for mutations', async () => {
    const payload = { catalogRecordId: 'catalog-1' };
    const createdItem = { uuid: 'inventory-1', catalogRecordId: 'catalog-1' };
    mockFetch.mockResolvedValueOnce(jsonResponse(createdItem));

    await expect(createInventoryItem(payload)).resolves.toEqual(createdItem);

    expect(mockGetSession).toHaveBeenCalledTimes(1);
    expect(requestUrl().pathname).toBe('/api/v1/inventory');
    expect(requestInit()).toMatchObject({
      method: 'POST',
      body: JSON.stringify(payload),
      headers: {
        Accept: 'application/json, application/problem+json',
        Authorization: 'Bearer session-access-token',
        'Content-Type': 'application/json',
      },
    });
  });

  test('uses an explicitly supplied access token without looking up the session', async () => {
    const profile = {
      id: 'user-1',
      name: 'Ana Sousa',
      email: 'ana@example.test',
      role: 'almoxarife',
      patente: 'Cap.',
      unidade: 'Holambra',
      telefoneContato: null,
      preferences: { theme: 'dark' },
    };
    mockFetch.mockResolvedValueOnce(jsonResponse(profile));

    await expect(getAppProfile('explicit-access-token')).resolves.toEqual(profile);

    expect(mockGetSession).not.toHaveBeenCalled();
    expect(requestUrl().pathname).toBe('/api/v1/me');
    expect(requestInit().headers).toMatchObject({
      Accept: 'application/json, application/problem+json',
      Authorization: 'Bearer explicit-access-token',
    });
  });

  test('uses the current Supabase session and sends query parameters', async () => {
    mockFetch.mockResolvedValueOnce(pagedResponse([], 2, 3));

    await listInventory({ q: 'bomba', status: 'active', page: 2, size: 10 });

    expect(mockGetSession).toHaveBeenCalledTimes(1);
    expect(requestUrl().pathname).toBe('/api/v1/inventory');
    expect(requestUrl().searchParams.get('q')).toBe('bomba');
    expect(requestUrl().searchParams.get('status')).toBe('active');
    expect(requestUrl().searchParams.get('page')).toBe('2');
    expect(requestUrl().searchParams.get('size')).toBe('10');
    expect(requestInit().headers).toMatchObject({
      Accept: 'application/json, application/problem+json',
      Authorization: 'Bearer session-access-token',
    });
  });

  test('rejects requests without a valid session before calling fetch', async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: null });

    const error = await captureError(listInventory());

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401 });
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe('profile API endpoints', () => {
  test('updates only the editable profile fields and returns the server profile', async () => {
    const payload = {
      name: 'Ana Sousa',
      patente: 'Cap.',
      unidade: 'Holambra',
      telefoneContato: null,
    };
    const updatedProfile = {
      id: 'user-1',
      ...payload,
      email: 'ana@example.test',
      role: 'almoxarife',
      preferences: { theme: 'dark' },
    };
    mockFetch.mockResolvedValueOnce(jsonResponse(updatedProfile));

    await expect(updateMyProfile(payload)).resolves.toEqual(updatedProfile);

    expect(requestUrl().pathname).toBe('/api/v1/me');
    expect(requestInit()).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify(payload),
      headers: {
        Authorization: 'Bearer session-access-token',
        'Content-Type': 'application/json',
      },
    });
  });

  test('searches profile units by the supplied name query', async () => {
    const result = {
      items: [{ name: 'Holambra' }],
      page: 0,
      size: 10,
      totalItems: 1,
      totalPages: 1,
    };
    mockFetch.mockResolvedValueOnce(jsonResponse(result));

    await expect(searchProfileUnits('Holambra')).resolves.toEqual(result);

    expect(requestUrl().pathname).toBe('/api/v1/catalog/units');
    expect(requestUrl().searchParams.get('q')).toBe('Holambra');
    expect(requestUrl().searchParams.get('page')).toBe('0');
    expect(requestUrl().searchParams.get('size')).toBe('10');
    expect(requestInit().headers).toMatchObject({ Authorization: 'Bearer session-access-token' });
  });

  test('patches user preferences independently from profile data', async () => {
    const patch = { tables: { inventory: { visibleColumns: ['description', 'unidade'] } } };
    mockFetch.mockResolvedValueOnce(jsonResponse(patch));

    await expect(patchUserPreferences(patch)).resolves.toEqual(patch);

    expect(requestUrl().pathname).toBe('/api/v1/me/preferences');
    expect(requestInit()).toMatchObject({
      method: 'PATCH',
      body: JSON.stringify(patch),
      headers: {
        Authorization: 'Bearer session-access-token',
        'Content-Type': 'application/json',
      },
    });
  });
});

describe('inventory location endpoints', () => {
  test('lists location entities with the requested filters and page', async () => {
    const result = { items: [{ id: 'location-1', eb: 'Holambra' }], page: 2, size: 15, totalItems: 46, totalPages: 4 };
    mockFetch.mockResolvedValueOnce(jsonResponse(result));

    await expect(listInventoryLocationEntities({ sgb: 'SGB 1', eb: 'Holambra', q: 'viatura', page: 2, size: 15 }))
      .resolves.toEqual(result);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/location-entities');
    expect(requestUrl().searchParams.get('sgb')).toBe('SGB 1');
    expect(requestUrl().searchParams.get('eb')).toBe('Holambra');
    expect(requestUrl().searchParams.get('q')).toBe('viatura');
    expect(requestUrl().searchParams.get('page')).toBe('2');
    expect(requestUrl().searchParams.get('size')).toBe('15');
  });

  test('loads all location entity pages and preserves the search filters', async () => {
    mockFetch
      .mockResolvedValueOnce(pagedResponse([{ id: 'location-1' }], 0, 2))
      .mockResolvedValueOnce(pagedResponse([{ id: 'location-2' }], 1, 2));

    const locations = await listAllInventoryLocationEntities({ sgb: 'SGB 1', eb: 'Holambra', q: 'sala' });

    expect(locations.map((location) => location.id)).toEqual(['location-1', 'location-2']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(requestUrl(0).searchParams.get('page')).toBe('0');
    expect(requestUrl(1).searchParams.get('page')).toBe('1');
    expect(requestUrl(0).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('sgb')).toBe('SGB 1');
    expect(requestUrl(1).searchParams.get('eb')).toBe('Holambra');
    expect(requestUrl(1).searchParams.get('q')).toBe('sala');
  });
});

describe('catalog API endpoints', () => {
  test('searches a catalog page with the requested query and page size', async () => {
    const result = { items: [{ id: 'catalog-1', description: 'Extintor' }], page: 1, size: 20, totalItems: 51, totalPages: 3 };
    mockFetch.mockResolvedValueOnce(jsonResponse(result));

    await expect(listCatalog('extintor', 1, 20)).resolves.toEqual(result);

    expect(requestUrl().pathname).toBe('/api/v1/catalog');
    expect(requestUrl().searchParams.get('q')).toBe('extintor');
    expect(requestUrl().searchParams.get('page')).toBe('1');
    expect(requestUrl().searchParams.get('size')).toBe('20');
  });
});

describe('inventory mutation endpoints', () => {
  test('patches an inventory item and serializes the update payload', async () => {
    const payload = { description: 'Extintor revisado', eb: 'Holambra', locationEntityId: 'location-1' };
    const updatedItem = { uuid: 'inventory-1', ...payload };
    mockFetch.mockResolvedValueOnce(jsonResponse(updatedItem));

    await expect(updateInventoryItem('inventory-1', payload)).resolves.toEqual(updatedItem);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/inventory-1');
    expect(requestInit()).toMatchObject({ method: 'PATCH', body: JSON.stringify(payload) });
  });

  test('sends an approve action without a rejection note', async () => {
    const approved = { uuid: 'inventory-1', status: 'active' };
    mockFetch.mockResolvedValueOnce(jsonResponse(approved));

    await expect(reviewInventoryItem('inventory-1', 'approve')).resolves.toEqual(approved);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/inventory-1/approve');
    expect(requestInit()).toMatchObject({ method: 'POST', body: '{}' });
  });

  test('sends a rejection note with the reject action', async () => {
    const note = 'Registro duplicado';
    const rejected = { uuid: 'inventory-1', status: 'rejected' };
    mockFetch.mockResolvedValueOnce(jsonResponse(rejected));

    await expect(reviewInventoryItem('inventory-1', 'reject', note)).resolves.toEqual(rejected);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/inventory-1/reject');
    expect(requestInit()).toMatchObject({ method: 'POST', body: JSON.stringify({ note }) });
  });
});

describe('API error handling', () => {
  test('maps validation problem details into ApiError', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({
      title: 'Validation failed',
      detail: 'Review the submitted data.',
      code: 'VALIDATION_FAILED',
      errors: [{ field: 'catalogRecordId', message: 'must be selected' }],
    }, 400));

    const error = await captureError(createInventoryItem({ catalogRecordId: 'invalid' }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ field: 'catalogRecordId', message: 'must be selected' }],
    });
    expect((error as Error).message).toContain('Review the submitted data.');
    expect((error as Error).message).toContain('catalogRecordId: must be selected');
  });

  test('uses a fallback message when an error response is not JSON', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 503,
      json: jest.fn().mockRejectedValue(new Error('Invalid JSON response')),
    } as unknown as Response);

    const error = await captureError(listInventory());

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 503 });
    expect((error as Error).message).toContain('API');
  });

  test.each([
    [401, { detail: 'Backend detail is ignored for expired sessions.' }, 'Sua sessão expirou ou não é válida. Entre novamente.'],
    [403, { detail: 'Backend detail is ignored for access restrictions.' }, ACCESS_RESTRICTION_MESSAGE],
    [404, {}, 'O registro não existe ou não está disponível para o seu perfil.'],
    [409, { detail: 'The item was changed by another user.' }, 'The item was changed by another user.'],
    [409, {}, 'Este registro mudou e a operação não pode ser concluída. Atualize a lista e tente novamente.'],
    [400, {}, 'Revise os dados informados e tente novamente.'],
    [502, { detail: 'Upstream unavailable.' }, 'Upstream unavailable.'],
    [503, { title: 'Service unavailable' }, 'Service unavailable'],
    [500, {}, 'A API não conseguiu concluir a solicitação.'],
  ])('maps HTTP %i problem responses to the shared client error contract', async (status, body, expectedMessage) => {
    mockFetch.mockResolvedValueOnce(jsonResponse(body, status));

    const error = await captureError(listInventory());

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status });
    expect((error as Error).message).toBe(expectedMessage);
  });

  test('maps a Supabase session lookup failure to an authentication error before fetch', async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: new Error('Session lookup failed') });

    const error = await captureError(listInventory());

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401 });
    expect((error as Error).message).toMatch(/recuperar sua sessão/i);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  test('maps network failures to a connection ApiError', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('fetch failed'));

    const error = await captureError(listInventory());

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0 });
    expect((error as Error).message).toMatch(/API/);
  });

  test('returns undefined for a successful no-content response without parsing JSON', async () => {
    const json = jest.fn();
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204, json } as unknown as Response);

    await expect(patchUserPreferences({ theme: 'dark' })).resolves.toBeUndefined();

    expect(json).not.toHaveBeenCalled();
  });
});

describe('API request cancellation', () => {
  test('passes the AbortSignal to fetch and preserves abort errors', async () => {
    const controller = new AbortController();
    const abortError = Object.assign(new Error('Request aborted'), { name: 'AbortError' });
    mockFetch.mockRejectedValueOnce(abortError);

    const error = await captureError(listInventory({}, { signal: controller.signal }));

    expect(requestInit().signal).toBe(controller.signal);
    expect(error).toBe(abortError);
  });
});

describe('paginated API requests', () => {
  test('loads every inventory page in order and preserves filters', async () => {
    mockFetch
      .mockResolvedValueOnce(pagedResponse([{ uuid: 'inventory-1' }], 0, 2))
      .mockResolvedValueOnce(pagedResponse([{ uuid: 'inventory-2' }], 1, 2));

    const items = await listAllInventory({ q: 'bomba', status: 'active' });

    expect(items.map((item) => item.uuid)).toEqual(['inventory-1', 'inventory-2']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(requestUrl(0).searchParams.get('page')).toBe('0');
    expect(requestUrl(1).searchParams.get('page')).toBe('1');
    expect(requestUrl(0).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('q')).toBe('bomba');
    expect(requestUrl(1).searchParams.get('status')).toBe('active');
  });

  test('loads every history page in order', async () => {
    mockFetch
      .mockResolvedValueOnce(pagedResponse([{ id: 'history-1' }], 0, 2))
      .mockResolvedValueOnce(pagedResponse([{ id: 'history-2' }], 1, 2));

    const entries = await listAllHistory('inventory-1');

    expect(entries.map((entry) => entry.id)).toEqual(['history-1', 'history-2']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(requestUrl(0).pathname).toBe('/api/v1/inventory/inventory-1/history');
    expect(requestUrl(0).searchParams.get('page')).toBe('0');
    expect(requestUrl(1).searchParams.get('page')).toBe('1');
    expect(requestUrl(0).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('size')).toBe('100');
  });
});
