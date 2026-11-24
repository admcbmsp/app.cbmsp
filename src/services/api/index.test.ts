import { getSupabaseClient } from '../supabase';
import {
  ApiError,
  createInventoryItem,
  getAppProfile,
  listAllHistory,
  listAllInventory,
  listInventory,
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
    mockFetch.mockResolvedValueOnce(jsonResponse({ uuid: 'inventory-1' }));

    await createInventoryItem(payload);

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
    mockFetch.mockResolvedValueOnce(jsonResponse({ id: 'user-1' }));

    await getAppProfile('explicit-access-token');

    expect(mockGetSession).not.toHaveBeenCalled();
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
