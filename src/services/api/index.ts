import type {
  ApiAppUserDto,
  InventoryHistoryEntryDto,
  InventoryItemDto,
  InventoryLocationEntityDto,
  InventoryLocationEntityQueryDto,
  InventoryMovementDto,
  InventoryMovementRequestDto,
  InventoryWriteOffRequestDto,
  InventoryQueryDto,
  InventoryTypeApprovalStatus,
  InventoryTypeDto,
  InventoryTypeHistoryEntryDto,
  InventoryTypeRequestHistoryDto,
  InventoryTypeRequestDto,
  InventoryWritePayloadDto,
  ManagedUserDto,
  ManagedUserRolePatchDto,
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
  parseInventoryHistoryEntry,
  parseInventoryItem,
  parseInventoryLocationEntity,
  parseInventoryMovement,
  parseInventoryWriteOffRequest,
  parseInventoryType,
  parseInventoryTypeHistoryEntry,
  parseInventoryTypeRequestHistory,
  parseManagedUser,
  parseManagedUsers,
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
  details?: Record<string, unknown>;

  constructor(
    status: number,
    message: string,
    code?: string,
    fieldErrors: ApiFieldErrorDto[] = [],
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.details = details;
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

    const message = response.status === 409 && problem.code === 'inventory_type_has_active_or_pending_items'
      ? `Não é possível inativar: ${Number(problem.details?.activeItems ?? 0)} bem(ns) ativo(s) e ${Number(problem.details?.pendingItems ?? 0)} pendente(s).`
      : response.status === 409 && problem.code === 'inventory_type_not_active'
        ? 'O tipo vinculado não está ativo. Peça ao administrador para deixá-lo ativo antes de reenviar este bem concreto.'
        : response.status === 409 && ['inventory_type_exists', 'inventory_type_duplicate'].includes(problem.code ?? '')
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

    throw new ApiError(response.status, message, problem.code, problem.errors ?? [], problem.details);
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

function queryString(values: Record<string, string | number | readonly string[] | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (Array.isArray(value)) {
      value.forEach((entry) => {
        if (entry !== '') params.append(key, entry);
      });
    } else if (value !== undefined && value !== '') {
      params.set(key, String(value));
    }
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

export const listManagedUsers = (options: ReadOptions = {}) => request<ManagedUserDto[]>(
  '/api/v1/admin/users',
  parseManagedUsers,
  { signal: options.signal },
);

export const updateManagedUserRole = (patch: ManagedUserRolePatchDto) => request<ManagedUserDto>(
  '/api/v1/admin/users/role',
  parseManagedUser,
  { method: 'PATCH', body: JSON.stringify(patch) },
);

export const updateMyProfile = (profile: UserProfilePatchDto) => request<ApiAppUserDto>('/api/v1/me', parseApiAppUser, {
  method: 'PATCH',
  body: JSON.stringify(profile),
});

export const searchProfileUnits = (q: string, options: ReadOptions = {}) =>
  request<PagedResultDto<ProfileUnitOptionDto>>(
    `/api/v1/inventory/locations/units${queryString({ q, page: 0, size: 10 })}`,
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
    inventoryTypeId: query.inventoryTypeId,
    q: query.q,
    status: query.status,
    operationalStatus: query.operationalStatus,
    lastTimeTouchedFrom: query.lastTimeTouchedFrom,
    lastTimeTouchedTo: query.lastTimeTouchedTo,
    sgb: query.sgb,
    eb: query.eb,
    place: query.place,
    page: query.page ?? 0,
    size: query.size ?? 25,
    sort: query.sort ?? 'updatedAt',
    direction: query.direction ?? 'desc',
  };
  return request<PagedResultDto<InventoryItemDto>>(
    `/api/v1/inventory/items${queryString(filters)}`,
    parsePagedResult(parseInventoryItem),
    { signal: options.signal },
  );
};

export function listAllInventory(query: Omit<InventoryQueryDto, 'page' | 'size'> = {}, options: ReadOptions = {}) {
  return fetchAllPages((page) => listInventory({ ...query, page, size: allPagesPageSize }, options));
}

export const listInventoryLocationEntities = (
  query: InventoryLocationEntityQueryDto,
  options: ReadOptions = {},
) => request<PagedResultDto<InventoryLocationEntityDto>>(
  `/api/v1/inventory/location-entities${queryString({
    level: query.level,
    parentId: query.parentId,
    q: query.q,
    page: query.page ?? 0,
    size: query.size ?? 100,
  })}`,
  parsePagedResult(parseInventoryLocationEntity),
  { signal: options.signal },
);

export function listAllInventoryLocationEntities(
  query: Omit<InventoryLocationEntityQueryDto, 'page' | 'size'>,
  options: ReadOptions = {},
) {
  return fetchAllPages((page) => listInventoryLocationEntities({ ...query, page, size: allPagesPageSize }, options));
}

export const listInventoryTypes = (
  q = '',
  page = 0,
  size = 25,
  approvalStatus: InventoryTypeApprovalStatus = 'approved',
  options: ReadOptions = {},
) => {
  const path = approvalStatus === 'approved'
    ? `/api/v1/inventory/types${queryString({ q, page, size })}`
    : `/api/v1/inventory/types/requests/${approvalStatus}${queryString({ page, size })}`;
  return request<PagedResultDto<InventoryTypeDto>>(
    path,
    parsePagedResult(parseInventoryType),
    { signal: options.signal },
  );
};

export const listAllInventoryTypes = (
  approvalStatus: InventoryTypeApprovalStatus = 'approved',
  options: ReadOptions = {},
) => fetchAllPages((page) => listInventoryTypes('', page, allPagesPageSize, approvalStatus, options));

export const listInventoryTypeHistory = (
  typeId: string,
  page = 0,
  size = 25,
  options: ReadOptions = {},
) => request<PagedResultDto<InventoryTypeHistoryEntryDto>>(
  `/api/v1/inventory/types/${typeId}/history${queryString({ page, size })}`,
  parsePagedResult(parseInventoryTypeHistoryEntry),
  { signal: options.signal },
);

export const listAllInventoryTypeHistory = (
  typeId: string,
  options: ReadOptions = {},
) => fetchAllPages((page) => listInventoryTypeHistory(typeId, page, allPagesPageSize, options));

export const listMyPendingInventoryTypes = (page = 0, size = 25, options: ReadOptions = {}) =>
  request<PagedResultDto<InventoryTypeDto>>(
    `/api/v1/inventory/types/requests/mine/pending${queryString({ page, size })}`,
    parsePagedResult(parseInventoryType),
    { signal: options.signal },
  );

export const listMyInventoryTypeRequests = (options: ReadOptions = {}) =>
  fetchAllPages((page) => request<PagedResultDto<InventoryTypeRequestHistoryDto>>(
    `/api/v1/inventory/types/requests/mine${queryString({ page, size: allPagesPageSize })}`,
    parsePagedResult(parseInventoryTypeRequestHistory),
    { signal: options.signal },
  ));

export const listRejectedInventoryTypeRequests = (options: ReadOptions = {}) =>
  fetchAllPages((page) => request<PagedResultDto<InventoryTypeRequestHistoryDto>>(
    `/api/v1/inventory/types/requests/rejected${queryString({ page, size: allPagesPageSize })}`,
    parsePagedResult(parseInventoryTypeRequestHistory),
    { signal: options.signal },
  ));

export const requestInventoryType = (payload: InventoryTypeRequestDto) => request<InventoryTypeDto>(
  '/api/v1/inventory/types',
  parseInventoryType,
  { method: 'POST', body: JSON.stringify(payload) },
);

export const resubmitInventoryType = (id: string, payload: InventoryTypeRequestDto) => request<InventoryTypeDto>(
  `/api/v1/inventory/types/${id}/resubmit`,
  parseInventoryType,
  { method: 'POST', body: JSON.stringify(payload) },
);

export const setInventoryTypeActive = (id: string, active: boolean) => request<InventoryTypeDto>(
  `/api/v1/inventory/types/${id}/${active ? 'activate' : 'deactivate'}`,
  parseInventoryType,
  { method: 'POST', body: '{}' },
);

export function reviewInventoryType(id: string, action: 'approve'): Promise<InventoryTypeDto>;
export function reviewInventoryType(id: string, action: 'reject', note: string): Promise<InventoryTypeDto>;
export function reviewInventoryType(
  id: string,
  action: 'approve' | 'reject',
  note?: string,
): Promise<InventoryTypeDto> {
  const cleanNote = note?.trim();
  if (action === 'reject' && !cleanNote) {
    return Promise.reject(new ApiError(400, 'Informe o motivo da rejeição do tipo.'));
  }
  return request<InventoryTypeDto>(
    `/api/v1/inventory/types/${id}/${action}`,
    parseInventoryType,
    { method: 'POST', body: JSON.stringify(cleanNote ? { note: cleanNote } : {}) },
  );
}

export const createInventoryMovement = (payload: InventoryMovementRequestDto) => request<InventoryMovementDto>(
  '/api/v1/inventory/movements',
  parseInventoryMovement,
  { method: 'POST', body: JSON.stringify(payload) },
);

export const listPendingInventoryItemRequests = (options: ReadOptions = {}) =>
  fetchAllPages((page) => listInventory({ status: 'pending', page, size: allPagesPageSize }, options));

export function reviewInventoryItem(id: string, action: 'approve'): Promise<InventoryItemDto>;
export function reviewInventoryItem(id: string, action: 'reject', note: string): Promise<InventoryItemDto>;
export function reviewInventoryItem(
  id: string,
  action: 'approve' | 'reject',
  note?: string,
): Promise<InventoryItemDto> {
  const cleanNote = note?.trim();
  if (action === 'reject' && !cleanNote) {
    return Promise.reject(new ApiError(400, 'Informe o motivo da rejeição do bem.'));
  }
  return request<InventoryItemDto>(
    `/api/v1/inventory/items/${id}/${action}`,
    parseInventoryItem,
    { method: 'POST', body: JSON.stringify(cleanNote ? { note: cleanNote } : {}) },
  );
}

export const requestInventoryWriteOff = (itemId: string, note: string) => request<InventoryWriteOffRequestDto>(
  `/api/v1/inventory/items/${itemId}/write-off-requests`,
  parseInventoryWriteOffRequest,
  { method: 'POST', body: JSON.stringify({ note: note.trim() }) },
);

const listInventoryWriteOffRequests = (path: string, options: ReadOptions = {}) =>
  fetchAllPages((page) => request<PagedResultDto<InventoryWriteOffRequestDto>>(
    `${path}${queryString({ page, size: allPagesPageSize })}`,
    parsePagedResult(parseInventoryWriteOffRequest),
    { signal: options.signal },
  ));

export const listPendingInventoryWriteOffRequests = (options: ReadOptions = {}) =>
  listInventoryWriteOffRequests('/api/v1/inventory/write-off-requests/pending', options);

export const listMyInventoryWriteOffRequests = (options: ReadOptions = {}) =>
  listInventoryWriteOffRequests('/api/v1/inventory/write-off-requests/mine', options);

export function reviewInventoryWriteOffRequest(id: string, action: 'approve'): Promise<InventoryWriteOffRequestDto>;
export function reviewInventoryWriteOffRequest(id: string, action: 'reject', note: string): Promise<InventoryWriteOffRequestDto>;
export function reviewInventoryWriteOffRequest(
  id: string,
  action: 'approve' | 'reject',
  note?: string,
): Promise<InventoryWriteOffRequestDto> {
  const cleanNote = note?.trim();
  if (action === 'reject' && !cleanNote) {
    return Promise.reject(new ApiError(400, 'Informe o motivo da rejeição da baixa.'));
  }
  return request<InventoryWriteOffRequestDto>(
    `/api/v1/inventory/write-off-requests/${id}/${action}`,
    parseInventoryWriteOffRequest,
    { method: 'POST', body: JSON.stringify(cleanNote ? { note: cleanNote } : {}) },
  );
}

export function listAllHistory(itemId: string, options: ReadOptions = {}) {
  return fetchAllPages(async (page) => {
    return request<PagedResultDto<InventoryHistoryEntryDto>>(
      `/api/v1/inventory/items/${itemId}/history?page=${page}&size=${allPagesPageSize}`,
      parsePagedResult(parseInventoryHistoryEntry),
      { signal: options.signal },
    );
  });
}

export const updateInventoryItem = (id: string, payload: InventoryWritePayloadDto) =>
  request<InventoryItemDto>(`/api/v1/inventory/items/${id}`, parseInventoryItem, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
