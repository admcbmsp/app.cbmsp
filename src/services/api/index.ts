import type {
  ApiAppUserDto,
  CatalogRecordDto,
  InventoryHistoryEntryDto,
  InventoryItemDto,
  InventoryLocationEntityDto,
  InventoryLocationEntityQueryDto,
  InventoryQueryDto,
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
  parsePagedResult,
  parseProfileUnitOption,
  parseUserPreferences,
} from './responseValidation';
import type { DtoParser } from './responseValidation';
import { getSupabaseClient } from '../supabase';

const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:8081').replace(/\/$/, '');
const allPagesPageSize = 100;
export const ACCESS_RESTRICTION_MESSAGE = 'O cadastro é restrito a integrantes do Corpo de Bombeiros Militar do Estado de São Paulo. Se você é elegível, entre em contato com o administrador e informe o e-mail usado para entrar.';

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
    throw new ApiError(0, `Não foi possível conectar à API em ${API_BASE_URL}. Verifique se o backend está iniciado.`);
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

    const validationDetails = (problem.errors ?? []).map(({ field, message: fieldMessage }) => `${field}: ${fieldMessage}`).join(' · ');
    const message = response.status === 401
      ? 'Sua sessão expirou ou não é válida. Entre novamente.'
      : response.status === 403
        ? ACCESS_RESTRICTION_MESSAGE
        : response.status === 404
          ? 'O registro não existe ou não está disponível para o seu perfil.'
          : response.status === 409
            ? problem.detail || 'Este registro mudou e a operação não pode ser concluída. Atualize a lista e tente novamente.'
            : response.status === 400
              ? [problem.detail || 'Revise os dados informados e tente novamente.', validationDetails].filter(Boolean).join(' ')
              : problem.detail || problem.title || 'A API não conseguiu concluir a solicitação.';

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

export function listAllProfileUnits(options: ReadOptions = {}) {
  return fetchAllPages((page) => request<PagedResultDto<ProfileUnitOptionDto>>(
    `/api/v1/catalog/units${queryString({ page, size: allPagesPageSize })}`,
    parsePagedResult(parseProfileUnitOption),
    { signal: options.signal },
  ));
}

export const patchUserPreferences = (patch: UserPreferencesPatchDto) =>
  request<UserPreferencesDto>('/api/v1/me/preferences', parseUserPreferences, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });

export const listInventory = (query: InventoryQueryDto = {}, options: ReadOptions = {}) => request<PagedResultDto<InventoryItemDto>>(
  `/api/v1/inventory${queryString({
    q: query.q,
    status: query.status,
    operationalStatus: query.operationalStatus,
    sgb: query.sgb,
    eb: query.eb,
    internalLocation: query.internalLocation,
    page: query.page ?? 0,
    size: query.size ?? 25,
    sort: query.sort ?? 'updatedAt',
    direction: query.direction ?? 'desc',
  })}`,
  parsePagedResult(parseInventoryItem),
  { signal: options.signal },
);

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

export function listAllHistory(itemId: string, options: ReadOptions = {}) {
  return fetchAllPages((page) => request<PagedResultDto<InventoryHistoryEntryDto>>(
    `/api/v1/inventory/${itemId}/history?page=${page}&size=${allPagesPageSize}`,
    parsePagedResult(parseInventoryHistoryEntry),
    { signal: options.signal },
  ));
}

export const createInventoryItem = (payload: InventoryWritePayloadDto) => request<InventoryItemDto>('/api/v1/inventory', parseInventoryItem, {
  method: 'POST',
  body: JSON.stringify(payload),
});

export const updateInventoryItem = (id: string, payload: InventoryWritePayloadDto) => request<InventoryItemDto>(`/api/v1/inventory/${id}`, parseInventoryItem, {
  method: 'PATCH',
  body: JSON.stringify(payload),
});

export const reviewInventoryItem = (id: string, action: 'approve' | 'reject', note?: string) => request<InventoryItemDto>(
  `/api/v1/inventory/${id}/${action}`,
  parseInventoryItem,
  { method: 'POST', body: JSON.stringify(note ? { note } : {}) },
);
