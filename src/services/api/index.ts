import type {
  ApiAppUserDto,
  CatalogRecordDto,
  InventoryHistoryEntryDto,
  InventoryItemDto,
  InventoryLocationEntityDto,
  InventoryLocationEntityQueryDto,
  InventoryMovementDto,
  InventoryMovementRequestDto,
  InventoryQueryDto,
  InventoryTypeApprovalStatus,
  InventoryTypeDto,
  InventoryTypeRequestDto,
  InventoryWritePayloadDto,
  PagedResultDto,
  ProfileUnitOptionDto,
  UserPreferencesDto,
  UserPreferencesPatchDto,
  UserProfilePatchDto,
} from './dto';
import type { ApiFieldErrorDto, ApiProblemDto } from './dto';
import {
  ApiResponseValidationError,
  parseApiAppUser,
  parseApiProblem,
  parseCatalogRecord,
  parseInventoryHistoryEntry,
  parseInventoryItem,
  parseInventoryLocationEntity,
  parseInventoryMovement,
  parseInventoryType,
  parsePagedResult,
  parseProfileUnitOption,
  parseUserPreferences,
} from './responseValidation';
import type { DtoParser } from './responseValidation';
import { getSupabaseClient } from '../supabase';

const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8081').replace(/\/$/, '');
const allPagesPageSize = 100;
export const ACCESS_RESTRICTION_MESSAGE = 'O acesso é restrito a integrantes do Corpo de Bombeiros Militar do Estado de São Paulo. Se você faz parte da corporação, solicite a liberação ao administrador informando seu e-mail.';

export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors: ApiFieldErrorDto[];

  constructor(status: number, message: string, code?: string, fieldErrors: ApiFieldErrorDto[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

interface ReadOptions {
  signal?: AbortSignal;
}

function isAbortError(error: unknown): boolean {
  return typeof error === 'object'
    && error !== null
    && 'name' in error
    && error.name === 'AbortError';
}

async function request<T>(path: string, parseResponse: DtoParser<T>, init: RequestInit = {}, accessToken?: string): Promise<T> {
  let token = accessToken;
  if (!token) {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error) {
      throw new ApiError(401, 'Não foi possível recuperar sua sessão. Entre novamente.');
    }
    token = data.session?.access_token;
  }

  if (!token) {
    throw new ApiError(401, 'Sua sessão expirou. Entre novamente.');
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json, application/problem+json',
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new ApiError(0, 'Não foi possível conectar ao sistema. Tente novamente em instantes.');
  }

  if (!response.ok) {
    let problem: ApiProblemDto = {};
    try {
      problem = parseApiProblem(await response.json());
    } catch (error) {
      if (isAbortError(error)) {
        throw error;
      }
      // The API may return an empty or non-JSON response for infrastructure errors.
    }

    const message = response.status === 409 && ['inventory_type_exists', 'inventory_type_duplicate'].includes(problem.code ?? '')
      ? 'Este tipo já está cadastrado. Use uma movimentação de estoque para incluir ou retirar uma unidade.'
      : response.status === 409 && ['catalog_type_not_approved', 'inventory_type_not_approved'].includes(problem.code ?? '')
        ? 'Este tipo ainda não foi aprovado e não pode ser usado em uma movimentação.'
        : response.status === 401
      ? 'Sua sessão expirou ou não é válida. Entre novamente.'
      : response.status === 403
        ? ACCESS_RESTRICTION_MESSAGE
        : response.status === 404
          ? 'Este bem não foi encontrado ou não está disponível para o seu acesso.'
          : response.status === 409
            ? 'Os dados deste bem foram alterados. Recarregue a tela e tente novamente.'
            : response.status === 400
              ? 'Confira os dados informados e tente novamente.'
              : 'Não foi possível concluir a solicitação. Tente novamente em instantes.';

    throw new ApiError(response.status, message, problem.code, problem.errors ?? []);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiResponseValidationError(path, 'o corpo deveria conter JSON válido');
  }

  try {
    return parseResponse(body, path);
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'o formato não corresponde ao contrato esperado';
    throw new ApiResponseValidationError(path, reason);
  }
}

function queryString(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  const query = params.toString();
  return query ? `?${query}` : '';
}

async function fetchAllPages<TItem>(
  fetchPage: (page: number) => Promise<PagedResultDto<TItem>>,
): Promise<TItem[]> {
  const firstPage = await fetchPage(0);
  const items = [...firstPage.items];

  for (let page = 1; page < firstPage.totalPages; page += 1) {
    const result = await fetchPage(page);
    items.push(...result.items);
  }

  return items;
}

export const getAppProfile = (accessToken: string) => request<ApiAppUserDto>('/api/v1/me', parseApiAppUser, {}, accessToken);

export const updateMyProfile = (profile: UserProfilePatchDto) => request<ApiAppUserDto>('/api/v1/me', parseApiAppUser, {
  method: 'PATCH',
  body: JSON.stringify(profile),
});

export const searchProfileUnits = (q: string, options: ReadOptions = {}) =>
  request<PagedResultDto<ProfileUnitOptionDto>>(
    `/api/v1/catalog/units${queryString({ q, page: 0, size: 10 })}`,
    parsePagedResult(parseProfileUnitOption),
    { signal: options.signal },
  );

export const patchUserPreferences = (patch: UserPreferencesPatchDto) =>
  request<UserPreferencesDto>('/api/v1/me/preferences', parseUserPreferences, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });

export const listInventory = async (query: InventoryQueryDto = {}, options: ReadOptions = {}) => {
  const filters = {
    inventoryTypeId: query.inventoryTypeId ?? query.catalogRecordId,
    q: query.q,
    status: query.status,
    operationalStatus: query.operationalStatus,
    state: query.state,
    quantidade: query.quantidade,
    lastTimeTouched: query.lastTimeTouched,
    sgb: query.sgb,
    eb: query.eb,
    internalLocation: query.internalLocation,
    page: query.page ?? 0,
    size: query.size ?? 25,
    sort: query.sort ?? 'updatedAt',
    direction: query.direction ?? 'desc',
  };
  try {
    return await request<PagedResultDto<InventoryItemDto>>(
      `/api/v1/inventory/items${queryString(filters)}`,
      parsePagedResult(parseInventoryItem),
      { signal: options.signal },
    );
  } catch (failure) {
    if (!(failure instanceof ApiError) || failure.status !== 404) throw failure;
    const { inventoryTypeId, ...legacyFilters } = filters;
    return request<PagedResultDto<InventoryItemDto>>(
      `/api/v1/inventory${queryString({ ...legacyFilters, catalogRecordId: inventoryTypeId })}`,
      parsePagedResult(parseInventoryItem),
      { signal: options.signal },
    );
  }
};

export function listAllInventory(query: Omit<InventoryQueryDto, 'page' | 'size'> = {}, options: ReadOptions = {}) {
  return fetchAllPages((page) => listInventory({ ...query, page, size: allPagesPageSize }, options));
}

export const listInventoryLocationEntities = (
  query: InventoryLocationEntityQueryDto = {},
  options: ReadOptions = {},
) => request<PagedResultDto<InventoryLocationEntityDto>>(
  `/api/v1/inventory/location-entities${queryString({
    sgb: query.sgb,
    eb: query.eb,
    q: query.q,
    page: query.page ?? 0,
    size: query.size ?? 100,
  })}`,
  parsePagedResult(parseInventoryLocationEntity),
  { signal: options.signal },
);

export function listAllInventoryLocationEntities(
  query: Omit<InventoryLocationEntityQueryDto, 'page' | 'size'> = {},
  options: ReadOptions = {},
) {
  return fetchAllPages((page) => listInventoryLocationEntities({ ...query, page, size: allPagesPageSize }, options));
}

export const listCatalog = (q = '', page = 0, size = 25, options: ReadOptions = {}) => request<PagedResultDto<CatalogRecordDto>>(
  `/api/v1/catalog${queryString({ q, page, size })}`,
  parsePagedResult(parseCatalogRecord),
  { signal: options.signal },
);

export const listInventoryTypes = (
  q = '',
  page = 0,
  size = 25,
  approvalStatus: InventoryTypeApprovalStatus | undefined = 'approved',
  options: ReadOptions = {},
) => request<PagedResultDto<InventoryTypeDto>>(
  `/api/v1/inventory/types${queryString({ q, approvalStatus, page, size })}`,
  parsePagedResult(parseInventoryType),
  { signal: options.signal },
).catch(async (failure: unknown) => {
  if (!(failure instanceof ApiError) || failure.status !== 404) throw failure;
  if (approvalStatus !== 'approved') {
    return { items: [], page, size, totalItems: 0, totalPages: 0 };
  }
  const legacy = await listCatalog(q, page, size, options);
  return {
    ...legacy,
    items: legacy.items.map((record) => ({ ...record, approvalStatus: 'approved' as const })),
  };
});

export const requestInventoryType = (payload: InventoryTypeRequestDto) => request<InventoryTypeDto>(
  '/api/v1/inventory/types',
  parseInventoryType,
  { method: 'POST', body: JSON.stringify(payload) },
);

export const reviewInventoryType = (
  id: string,
  action: 'approve' | 'reject',
  note?: string,
) => request<InventoryTypeDto>(
  `/api/v1/inventory/types/${id}/${action}`,
  parseInventoryType,
  { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
);

export const createInventoryMovement = (payload: InventoryMovementRequestDto) => request<InventoryMovementDto>(
  '/api/v1/inventory/movements',
  parseInventoryMovement,
  { method: 'POST', body: JSON.stringify(payload) },
);

export function listAllHistory(itemId: string, options: ReadOptions = {}) {
  return fetchAllPages(async (page) => {
    const parser = parsePagedResult(parseInventoryHistoryEntry);
    try {
      return await request<PagedResultDto<InventoryHistoryEntryDto>>(
        `/api/v1/inventory/items/${itemId}/history?page=${page}&size=${allPagesPageSize}`,
        parser,
        { signal: options.signal },
      );
    } catch (failure) {
      if (!(failure instanceof ApiError) || failure.status !== 404) throw failure;
      return request<PagedResultDto<InventoryHistoryEntryDto>>(
        `/api/v1/inventory/${itemId}/history?page=${page}&size=${allPagesPageSize}`,
        parser,
        { signal: options.signal },
      );
    }
  });
}

export const createInventoryItem = (payload: InventoryWritePayloadDto) => request<InventoryItemDto>('/api/v1/inventory/items', parseInventoryItem, {
  method: 'POST',
  body: JSON.stringify(payload),
});

export const updateInventoryItem = async (id: string, payload: InventoryWritePayloadDto) => {
  try {
    return await request<InventoryItemDto>(`/api/v1/inventory/items/${id}`, parseInventoryItem, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  } catch (failure) {
    if (!(failure instanceof ApiError) || failure.status !== 404) throw failure;
    return request<InventoryItemDto>(`/api/v1/inventory/${id}`, parseInventoryItem, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }
};

export const reviewInventoryItem = (id: string, action: 'approve' | 'reject', note?: string) => request<InventoryItemDto>(
  `/api/v1/inventory/items/${id}/${action}`,
  parseInventoryItem,
  { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
);
