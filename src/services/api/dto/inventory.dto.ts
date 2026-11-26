import type { ItemState, ItemStatus, OperationalStatus } from '../../../types/domain';

/** Inventory DTO returned by the inventory endpoints. */
export interface InventoryItemDto {
  uuid: string;
  catalogRecordId: string;
  type: string;
  catalogCategory?: string | null;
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
  locationEntityId?: string | null;
  locationEntity?: InventoryLocationEntityDto | null;
  quantidade: number;
  createdAt: string;
  updatedAt: string;
  lastTimeTouched: string;
}

/** Existing physical location option returned by the inventory API. */
export interface InventoryLocationEntityDto {
  id: string;
  sgb: string;
  eb: string;
  type: string;
  identifier: string;
  parentId: string | null;
  path: string;
}

/** Filters supported by the read-only location entity endpoint. */
export interface InventoryLocationEntityQueryDto {
  sgb?: string;
  eb?: string;
  q?: string;
  page?: number;
  size?: number;
}

/** History DTO returned by an inventory history endpoint. */
export interface InventoryHistoryEntryDto {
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
}

/** Query parameters supported by GET /api/v1/inventory. */
export interface InventoryQueryDto {
  catalogRecordId?: string;
  q?: string;
  status?: ItemStatus | '';
  operationalStatus?: OperationalStatus | '__null__' | '';
  state?: ItemState | '__null__' | '';
  quantidade?: number | '__null__';
  lastTimeTouched?: string | '__null__';
  sgb?: string;
  eb?: string | '__null__';
  internalLocation?: string;
  page?: number;
  size?: number;
  sort?: 'updatedAt' | 'nrPatrimonio' | 'description' | 'type' | 'valor' | 'sgb' | 'eb' | 'internalLocation';
  direction?: 'asc' | 'desc';
}

/** Request DTO used to create or update an inventory item. */
export interface InventoryWritePayloadDto {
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
  locationEntityId?: string | null;
}
