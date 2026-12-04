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
  origin: string | null;
  state: ItemState | null;
  operationalStatus: OperationalStatus | null;
  valor: number | null;
  nrPatrimonio: string;
  status: ItemStatus;
  sgbId: string;
  sgb: string | null;
  ebId: string;
  eb: string | null;
  placeId: string;
  place: string;
  quantidade: number;
  createdAt: string;
  updatedAt: string;
  lastTimeTouched: string;
}

export const inventoryTypeNameOf = (item: InventoryItemDto) => item.inventoryTypeName ?? item.type;

/** Existing physical location option returned by the inventory API. */
export interface InventoryLocationEntityDto {
  id: string;
  sgbId: string | null;
  ebId: string | null;
  sgb: string | null;
  eb: string | null;
  type: string;
  identifier: string;
  parentId: string | null;
  path: string;
}

/** Filters supported by the read-only location entity endpoint. */
export interface InventoryLocationEntityQueryDto {
  level: 'sgb' | 'eb' | 'place';
  parentId?: string;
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

/** Query parameters supported by GET /api/v1/inventory/items. */
export interface InventoryQueryDto {
  inventoryTypeId?: string;
  q?: string;
  status?: ItemStatus | '';
  operationalStatus?: OperationalStatus | '';
  lastTimeTouchedFrom?: string;
  lastTimeTouchedTo?: string;
  sgb?: string;
  eb?: string | string[];
  place?: string;
  page?: number;
  size?: number;
  sort?: 'updatedAt' | 'nrPatrimonio' | 'description' | 'type' | 'valor' | 'sgb' | 'eb' | 'place';
  direction?: 'asc' | 'desc';
}

/** Request DTO used to create or update an inventory item. */
export interface InventoryWritePayloadDto {
  sgbId?: string;
  ebId?: string;
  placeId?: string;
  notes?: string | null;
  description?: string | null;
  origin?: string | null;
  valor?: number | null;
  operationalStatus?: OperationalStatus | null;
  state?: ItemState | null;
  nrPatrimonio?: string;
}

export type InventoryTypeApprovalStatus = 'pending' | 'approved' | 'inactive' | 'rejected';

/** Master inventory type, approved before it can be used in stock movements. */
export interface InventoryTypeDto {
  id: string;
  name: string;
  standardizedCode: string | null;
  category: string | null;
  subcategory: string | null;
  approvalStatus: InventoryTypeApprovalStatus;
}

export interface InventoryTypeHistoryEntryDto {
  id: string;
  actorAppUserId: string;
  actorName: string | null;
  occurredAt: string;
  previousStatus: InventoryTypeApprovalStatus | null;
  nextStatus: InventoryTypeApprovalStatus;
  note: string | null;
}

export type InventoryWriteOffStatus = 'pending' | 'approved' | 'rejected';

export interface InventoryWriteOffRequestDto {
  id: string;
  inventoryItemId: string;
  inventoryTypeName: string;
  patrimonyNumber: string;
  status: InventoryWriteOffStatus;
  requestedByName: string | null;
  requestNote: string;
  requestedAt: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
}

/** Review metadata shown to the requester in their own request history. */
export interface InventoryTypeRequestHistoryDto extends InventoryTypeDto {
  requestedByName: string | null;
  requestedAt: string;
  reviewedAt: string | null;
  reviewedByName: string | null;
  reviewNote: string | null;
}

/** New master type request; the API always creates it as pending. */
export interface InventoryTypeRequestDto {
  name: string;
  standardizedCode?: string | null;
  category?: string | null;
  subcategory?: string | null;
}

export type InventoryMovementAction = 'entry' | 'transfer' | 'write_off' | 'exit';
export type InventoryMovementRequestAction = 'entry' | 'transfer';

/** Physical unit data collected as part of an inventory entry. */
export interface InventoryEntryItemDto {
  nrPatrimonio: string;
  sgbId: string;
  ebId: string;
  placeId: string;
  operationalStatus: OperationalStatus;
  state: ItemState;
  valor?: number | null;
  origin?: string | null;
}

/** A stock operation against one physical item. Entry creates the item. */
export interface InventoryMovementRequestDto {
  action: InventoryMovementRequestAction;
  inventoryTypeId?: string;
  inventoryItemId?: string;
  item?: InventoryEntryItemDto;
  destinationSgbId?: string | null;
  destinationEbId?: string | null;
  destinationPlaceId?: string | null;
  notes?: string | null;
}

export interface InventoryMovementDto {
  id: string;
  action: InventoryMovementAction;
  inventoryItemId: string;
  occurredAt: string;
}
