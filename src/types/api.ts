import type { ItemState, ItemStatus, OperationalStatus, UserRole } from './domain';

export type { ItemState, ItemStatus, OperationalStatus, UserRole } from './domain';

/** Response DTO returned by GET /api/v1/me. */
export type ApiAppUserDto = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

/** Response DTO returned by the catalog endpoints. */
export type CatalogRecordDto = {
  id: string;
  name: string;
  standardizedCode: string | null;
  category: string | null;
  subcategory: string | null;
  description: string | null;
};

/** Response DTO returned by the inventory endpoints. */
export type InventoryItemDto = {
  uuid: string;
  catalogRecordId: string;
  type: string;
  description: string | null;
  brand: string | null;
  model: string | null;
  specification: string | null;
  origin: string | null;
  acquisitionDate: string | null;
  manufactureDate: string | null;
  state: ItemState | null;
  operationalStatus: OperationalStatus | null;
  valor: number | null;
  nrPatrimonio: string | null;
  status: ItemStatus;
  sgb: string | null;
  eb: string | null;
  internalLocation: string | null;
  quantidade: number;
  createdAt: string;
  updatedAt: string;
  lastTimeTouched: string;
};

/** Response DTO returned by an inventory history endpoint. */
export type InventoryHistoryEntryDto = {
  id: string;
  action: string;
  userId: string | null;
  userName: string | null;
  timestamp: string;
  summary: string;
  documentReference?: string | null;
  previousStatus?: ItemStatus | null;
  nextStatus?: ItemStatus | null;
  previousSgb?: string | null;
  nextSgb?: string | null;
  previousEb?: string | null;
  nextEb?: string | null;
  previousInternalLocation?: string | null;
  nextInternalLocation?: string | null;
};

export type PagedResultDto<T> = {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

/** Query parameters supported by GET /api/v1/inventory. */
export type InventoryQueryDto = {
  q?: string;
  status?: ItemStatus | '';
  operationalStatus?: OperationalStatus | '';
  sgb?: string;
  eb?: string;
  internalLocation?: string;
  page?: number;
  size?: number;
  sort?: 'updatedAt' | 'nrPatrimonio' | 'description' | 'type' | 'valor' | 'sgb' | 'eb' | 'internalLocation';
  direction?: 'asc' | 'desc';
};

/** Request DTO used to create or update an inventory item. */
export type InventoryWritePayloadDto = {
  catalogRecordId?: string;
  description?: string | null;
  brand?: string | null;
  model?: string | null;
  specification?: string | null;
  origin?: string | null;
  valor?: number | null;
  acquisitionDate?: string | null;
  manufactureDate?: string | null;
  operationalStatus?: OperationalStatus | null;
  state?: ItemState | null;
  nrPatrimonio?: string | null;
  status?: ItemStatus;
  sgb?: string | null;
  eb?: string | null;
  internalLocation?: string | null;
};

// Compatibility aliases keep existing call sites stable while production code
// moves to the explicit API DTO names above.
export type AppUser = ApiAppUserDto;
export type CatalogRecord = CatalogRecordDto;
export type InventoryItem = InventoryItemDto;
export type InventoryHistoryEntry = InventoryHistoryEntryDto;
export type PagedResult<T> = PagedResultDto<T>;
export type InventoryQuery = InventoryQueryDto;
export type InventoryWritePayload = InventoryWritePayloadDto;
