import type { ItemState, ItemStatus, OperationalStatus } from '../../../types/domain';

/** Inventory DTO returned by the inventory endpoints. */
export interface InventoryItemDto {
  uuid: string;
  /** Canonical type identifier. */
  inventoryTypeId?: string;
  /** @deprecated Accepted while older API responses are still in use. */
  catalogRecordId?: string;
  /** Canonical display name of the master type. */
  inventoryTypeName?: string;
  /** @deprecated Use inventoryTypeName. */
  type: string;
  catalogCategory?: string | null;
  description: string | null;
  /** @deprecated Store item-specific brand details in description. */
  brand?: string | null;
  /** @deprecated Store item-specific model details in description. */
  model?: string | null;
  specification: string | null;
  origin: string | null;
  acquisitionDate: string | null;
  manufactureDate: string | null;
  state: ItemState | null;
  operationalStatus: OperationalStatus | null;
  valor: number | null;
  nrPatrimonio: string;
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

export const inventoryTypeNameOf = (item: InventoryItemDto) => item.inventoryTypeName ?? item.type;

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
  inventoryTypeId?: string;
  /** @deprecated Use inventoryTypeId. */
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
  inventoryTypeId?: string;
  /** @deprecated Use inventoryTypeId. */
  type?: string;
  /** @deprecated Use inventoryTypeId. */
  catalogRecordId?: string;
  description?: string | null;
  /** @deprecated Store item-specific brand details in description. */
  brand?: string | null;
  /** @deprecated Store item-specific model details in description. */
  model?: string | null;
  specification?: string | null;
  origin?: string | null;
  valor?: number | null;
  acquisitionDate?: string | null;
  manufactureDate?: string | null;
  operationalStatus?: OperationalStatus | null;
  state?: ItemState | null;
  nrPatrimonio?: string;
  status?: ItemStatus;
  sgb?: string | null;
  eb?: string | null;
  internalLocation?: string | null;
  locationEntityId?: string | null;
}

export type InventoryTypeApprovalStatus = 'pending' | 'approved' | 'rejected';

/** Master inventory type, approved before it can be used in stock movements. */
export interface InventoryTypeDto {
  id: string;
  name: string;
  standardizedCode: string | null;
  category: string | null;
  subcategory: string | null;
  approvalStatus: InventoryTypeApprovalStatus;
}

/** New master type request; the API always creates it as pending. */
export interface InventoryTypeRequestDto {
  name: string;
  standardizedCode?: string | null;
  category?: string | null;
  subcategory?: string | null;
}

export type InventoryMovementAction = 'entry' | 'exit' | 'transfer';

/** Physical unit data collected as part of an inventory entry. */
export interface InventoryEntryItemDto {
  nrPatrimonio: string;
  description?: string | null;
  locationEntityId: string;
  operationalStatus?: OperationalStatus | null;
  state?: ItemState | null;
  valor?: number | null;
  origin?: string | null;
  acquisitionDate?: string | null;
  manufactureDate?: string | null;
  specification?: string | null;
}

/** A stock operation against one physical item. Entry creates the item. */
export interface InventoryMovementRequestDto {
  action: InventoryMovementAction;
  inventoryTypeId?: string;
  inventoryItemId?: string;
  item?: InventoryEntryItemDto;
  destinationLocationEntityId?: string | null;
  reason?: string | null;
  documentReference?: string | null;
}

export interface InventoryMovementDto {
  id: string;
  action: InventoryMovementAction;
  inventoryItemId: string;
  occurredAt: string;
}
