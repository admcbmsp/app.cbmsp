import { getSupabaseClient } from '../supabase';
import {
  ACCESS_RESTRICTION_MESSAGE,
  ApiError,
  getAppProfile,
  listAllHistory,
  listAllInventory,
  listAllInventoryLocationEntities,
  listInventory,
  listInventoryLocationEntities,
  listInventoryTypes,
  patchUserPreferences,
  requestInventoryType,
  reviewInventoryType,
  searchProfileUnits,
  updateInventoryItem,
  updateMyProfile,
} from './index';
import type {
  InventoryHistoryEntryDto,
  InventoryItemDto,
  InventoryLocationEntityDto,
  InventoryTypeDto,
} from './dto';
import { ApiResponseValidationError } from './responseValidation';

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

function inventoryItem(overrides: Partial<InventoryItemDto> = {}): InventoryItemDto {
  return {
    uuid: 'inventory-1',
    inventoryTypeId: 'type-1',
    catalogRecordId: 'type-1',
    type: 'Equipamento',
    inventoryTypeName: 'Equipamento',
    description: 'Capacete',
    brand: null,
    model: null,
    origin: null,
    state: 'bom',
    operationalStatus: 'operacional',
    valor: null,
    nrPatrimonio: 'CBM-001',
    status: 'active',
    sgbId: 'sgb-1',
    sgb: '1º SGB',
    ebId: 'eb-1',
    eb: 'Central',
    placeId: 'location-1',
    place: 'Sala 1',
    quantidade: 1,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-01T10:00:00Z',
    lastTimeTouched: '2026-01-01T10:00:00Z',
    ...overrides,
  };
}

function locationEntity(overrides: Partial<InventoryLocationEntityDto> = {}): InventoryLocationEntityDto {
  return {
    id: 'location-1',
    sgbId: 'sgb-1',
    ebId: 'eb-1',
    sgb: '1º SGB',
    eb: 'Central',
    type: 'Sala',
    identifier: 'Sala 1',
    parentId: null,
    path: '1º SGB / Central / Sala 1',
    ...overrides,
  };
}

function inventoryType(overrides: Partial<InventoryTypeDto> = {}): InventoryTypeDto {
  return {
    id: 'type-1',
    name: 'Extintor',
    standardizedCode: 'EXT-001',
    category: 'Segurança',
    subcategory: null,
    approvalStatus: 'approved',
    ...overrides,
  };
}

function historyEntry(overrides: Partial<InventoryHistoryEntryDto> = {}): InventoryHistoryEntryDto {
  return {
    id: 'history-1',
    action: 'updated',
    userId: 'user-1',
    userName: 'Ana Sousa',
    timestamp: '2026-01-01T10:00:00Z',
    summary: 'Item atualizado.',
    ...overrides,
  };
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
test('uses the current Supabase access token and JSON headers for inventory type requests', async () => {
    const payload = { name: 'Extintor', standardizedCode: 'EXT-001' };
    const createdType = inventoryType({ approvalStatus: 'pending' });
    mockFetch.mockResolvedValueOnce(jsonResponse(createdType));

    await expect(requestInventoryType(payload)).resolves.toEqual(createdType);

    expect(mockGetSession).toHaveBeenCalledTimes(1);
    expect(requestUrl().pathname).toBe('/api/v1/inventory/types');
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
    expect(requestUrl().pathname).toBe('/api/v1/inventory/items');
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

    expect(requestUrl().pathname).toBe('/api/v1/inventory/locations/units');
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
    const location = locationEntity({ eb: 'Holambra', identifier: 'Sala de materiais' });
    const result = { items: [location], page: 2, size: 15, totalItems: 46, totalPages: 4 };
    mockFetch.mockResolvedValueOnce(jsonResponse(result));

    await expect(listInventoryLocationEntities({
      level: 'place', parentId: 'eb-1', q: 'viatura', page: 2, size: 15,
    }))
      .resolves.toEqual(result);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/location-entities');
    expect(requestUrl().searchParams.get('level')).toBe('place');
    expect(requestUrl().searchParams.get('parentId')).toBe('eb-1');
    expect(requestUrl().searchParams.get('q')).toBe('viatura');
    expect(requestUrl().searchParams.get('page')).toBe('2');
    expect(requestUrl().searchParams.get('size')).toBe('15');
  });

  test('loads all location entity pages and preserves the search filters', async () => {
    mockFetch
      .mockResolvedValueOnce(pagedResponse([locationEntity({ id: 'location-1' })], 0, 2))
      .mockResolvedValueOnce(pagedResponse([locationEntity({ id: 'location-2' })], 1, 2));

    const locations = await listAllInventoryLocationEntities({ level: 'place', parentId: 'eb-1', q: 'sala' });

    expect(locations.map((location) => location.id)).toEqual(['location-1', 'location-2']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(requestUrl(0).searchParams.get('page')).toBe('0');
    expect(requestUrl(1).searchParams.get('page')).toBe('1');
    expect(requestUrl(0).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('level')).toBe('place');
    expect(requestUrl(1).searchParams.get('parentId')).toBe('eb-1');
    expect(requestUrl(1).searchParams.get('q')).toBe('sala');
  });
});

describe('inventory type API endpoints', () => {
  test('searches approved types with the requested query and page size', async () => {
    const result = { items: [inventoryType()], page: 1, size: 20, totalItems: 51, totalPages: 3 };
    mockFetch.mockResolvedValueOnce(jsonResponse(result));

    await expect(listInventoryTypes('extintor', 1, 20)).resolves.toEqual(result);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/types');
    expect(requestUrl().searchParams.get('q')).toBe('extintor');
    expect(requestUrl().searchParams.get('page')).toBe('1');
    expect(requestUrl().searchParams.get('size')).toBe('20');
    expect(requestUrl().searchParams.has('approvalStatus')).toBe(false);
  });

  test('loads pending type requests through the dedicated backend route', async () => {
    const result = {
      items: [inventoryType({ approvalStatus: 'pending' })],
      page: 0,
      size: 100,
      totalItems: 1,
      totalPages: 1,
    };
    mockFetch.mockResolvedValueOnce(jsonResponse(result));

    await expect(listInventoryTypes('', 0, 100, 'pending')).resolves.toEqual(result);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/types/requests/pending');
    expect(requestUrl().searchParams.get('page')).toBe('0');
    expect(requestUrl().searchParams.get('size')).toBe('100');
    expect(requestUrl().searchParams.has('approvalStatus')).toBe(false);
  });
});

describe('inventory mutation endpoints', () => {
  test('patches an inventory item and serializes the update payload', async () => {
    const payload = { description: 'Extintor revisado' };
    const updatedItem = inventoryItem(payload);
    mockFetch.mockResolvedValueOnce(jsonResponse(updatedItem));

    await expect(updateInventoryItem('inventory-1', payload)).resolves.toEqual(updatedItem);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/items/inventory-1');
    expect(requestInit()).toMatchObject({ method: 'PATCH', body: JSON.stringify(payload) });
  });

  test('approves an inventory type without a rejection note', async () => {
    const approved = inventoryType({ approvalStatus: 'approved' });
    mockFetch.mockResolvedValueOnce(jsonResponse(approved));

    await expect(reviewInventoryType('type-1', 'approve')).resolves.toEqual(approved);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/types/type-1/approve');
    expect(requestInit()).toMatchObject({ method: 'POST', body: '{}' });
  });

  test('sends a rejection note when rejecting an inventory type', async () => {
    const note = 'Registro duplicado';
    const rejected = inventoryType({ approvalStatus: 'rejected' });
    mockFetch.mockResolvedValueOnce(jsonResponse(rejected));

    await expect(reviewInventoryType('type-1', 'reject', note)).resolves.toEqual(rejected);

    expect(requestUrl().pathname).toBe('/api/v1/inventory/types/type-1/reject');
    expect(requestInit()).toMatchObject({ method: 'POST', body: JSON.stringify({ note }) });
  });
});

describe('API error handling', () => {
  test('maps validation problem details into ApiError', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({
      title: 'Validation failed',
      detail: 'Review the submitted data.',
      code: 'VALIDATION_FAILED',
      errors: [{ field: 'name', message: 'must be valid' }],
    }, 400));

    const error = await captureError(requestInventoryType({ name: '' }));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'VALIDATION_FAILED',
      fieldErrors: [{ field: 'name', message: 'must be valid' }],
    });
    expect((error as Error).message).toBe('Confira os dados informados e tente novamente.');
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
    expect((error as Error).message).toContain('concluir');
  });

  test.each([
    [401, { detail: 'Backend detail is ignored for expired sessions.' }, 'Sua sessão expirou ou não é válida. Entre novamente.'],
    [403, { detail: 'Backend detail is ignored for access restrictions.' }, ACCESS_RESTRICTION_MESSAGE],
    [404, {}, 'Este bem não foi encontrado ou não está disponível para o seu acesso.'],
    [409, { detail: 'The item was changed by another user.' }, 'Os dados deste bem foram alterados. Recarregue a tela e tente novamente.'],
    [409, {}, 'Os dados deste bem foram alterados. Recarregue a tela e tente novamente.'],
    [400, {}, 'Confira os dados informados e tente novamente.'],
    [502, { detail: 'Upstream unavailable.' }, 'Não foi possível concluir a solicitação. Tente novamente em instantes.'],
    [503, { title: 'Service unavailable' }, 'Não foi possível concluir a solicitação. Tente novamente em instantes.'],
    [500, {}, 'Não foi possível concluir a solicitação. Tente novamente em instantes.'],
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
    expect((error as Error).message).toContain('conectar');
  });

  test('returns undefined for a successful no-content response without parsing JSON', async () => {
    const json = jest.fn();
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204, json } as unknown as Response);

    await expect(patchUserPreferences({ theme: 'dark' })).resolves.toBeUndefined();

    expect(json).not.toHaveBeenCalled();
  });

  test('rejects a successful response that does not match the inventory DTO contract', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({
      items: [{ uuid: 'inventory-1', status: 'unknown' }],
      page: 0,
      size: 25,
      totalItems: 1,
      totalPages: 1,
    }));

    const error = await captureError(listInventory());

    expect(error).toBeInstanceOf(ApiResponseValidationError);
    expect(error).toMatchObject({ endpoint: expect.stringContaining('/api/v1/inventory/items') });
    expect((error as ApiResponseValidationError).reason).toContain('items[0].inventoryTypeId');
  });

  test('rejects a successful profile response with an unsupported user role', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({
      id: 'user-1',
      name: 'Ana Sousa',
      email: 'ana@example.test',
      role: 'superuser',
    }));

    const error = await captureError(getAppProfile('explicit-token'));

    expect(error).toBeInstanceOf(ApiResponseValidationError);
    expect((error as ApiResponseValidationError).reason).toContain('/api/v1/me.role');
  });

  test('converts invalid successful JSON into a response validation error', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn().mockRejectedValue(new Error('Invalid JSON response')),
    } as unknown as Response);

    const error = await captureError(listInventoryTypes());

    expect(error).toBeInstanceOf(ApiResponseValidationError);
    expect((error as ApiResponseValidationError).reason).toContain('JSON válido');
  });

  test('ignores malformed field entries in problem responses while retaining the HTTP error', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({
      detail: 'Review the request.',
      errors: [null, { field: 'description', message: 'is required' }, { field: 'invalid' }],
    }, 400));

    const error = await captureError(updateInventoryItem('inventory-1', {}));

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      fieldErrors: [{ field: 'description', message: 'is required' }],
    });
    expect((error as Error).message).toBe('Confira os dados informados e tente novamente.');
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
      .mockResolvedValueOnce(pagedResponse([inventoryItem({ uuid: 'inventory-1' })], 0, 2))
      .mockResolvedValueOnce(pagedResponse([inventoryItem({ uuid: 'inventory-2' })], 1, 2));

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
      .mockResolvedValueOnce(pagedResponse([historyEntry({ id: 'history-1' })], 0, 2))
      .mockResolvedValueOnce(pagedResponse([historyEntry({ id: 'history-2' })], 1, 2));

    const entries = await listAllHistory('inventory-1');

    expect(entries.map((entry) => entry.id)).toEqual(['history-1', 'history-2']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(requestUrl(0).pathname).toBe('/api/v1/inventory/items/inventory-1/history');
    expect(requestUrl(0).searchParams.get('page')).toBe('0');
    expect(requestUrl(1).searchParams.get('page')).toBe('1');
    expect(requestUrl(0).searchParams.get('size')).toBe('100');
    expect(requestUrl(1).searchParams.get('size')).toBe('100');
  });
});
