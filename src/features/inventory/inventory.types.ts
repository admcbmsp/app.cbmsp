import type {
  ApiAppUserDto as AppUser,
  InventoryItemDto as InventoryItem,
  InventoryMovementRequestDto as InventoryMovementRequest,
  InventoryTypeRequestHistoryDto,
  InventoryTypeDto,
  InventoryTypeRequestDto as InventoryTypeRequest,
  InventoryWritePayloadDto as InventoryWritePayload,
  UserPreferencesDto,
  UserPreferencesPatchDto,
} from '../../services/api/dto';
import type { ItemState, ItemStatus, OperationalStatus, UserRole } from '../../types/domain';
import type { ToastMessage } from '../shared/shared.types';

export type ColumnKey =
  | 'nrPatrimonio'
  | 'item'
  | 'uuid'
  | 'type'
  | 'catalogCategory'
  | 'sgb'
  | 'eb'
  | 'internalLocation'
  | 'state'
  | 'operationalStatus'
  | 'valor'
  | 'status'
  | 'lastTimeTouched';

export type InventoryGroupColumnKey = 'description' | 'total' | 'registrationStatus' | `operational:${OperationalStatus}` | `status:${ItemStatus}`;

export interface InventoryColumn {
  key: ColumnKey;
  label: string;
}

export interface InventoryFormState {
  sgbId: string;
  ebId: string;
  placeId: string;
  description: string;
  origin: string;
  state: ItemState | '';
  operationalStatus: OperationalStatus | '';
  valor: string;
  nrPatrimonio: string;
}

export interface EditInventoryModalState {
  mode: 'edit';
  item: InventoryItem;
}

export type InventoryModalState = EditInventoryModalState | null;

export interface InventoryPageProps {
  user: AppUser;
  preferences: UserPreferencesDto;
  savePreferences: (patch: UserPreferencesPatchDto) => Promise<UserPreferencesDto>;
  refreshKey: number;
  onError: (error: unknown) => void;
  openHistory: (item: InventoryItem) => void;
  edit: (item: InventoryItem) => void;
  toggleInventoryType?: (typeId: string, active: boolean) => void;
  requestTypeActivation?: (type: InventoryTypeDto, action: 'approve' | 'reactivate') => void;
  openInventoryTypeHistory?: (type: InventoryTypeDto) => void;
  /** @deprecated Unit approvals moved to master type requests. */
  approve?: (item: InventoryItem) => void;
  /** @deprecated Unit approvals moved to master type requests. */
  reject?: (item: InventoryItem) => void;
  selectedInventoryTypeId?: string | null;
  selectedInventoryTypeName?: string | null;
  openInventoryType?: (inventoryTypeId: string, name: string) => void;
  /** @deprecated Remove after all callers use inventory type terminology. */
  selectedCatalogRecordId?: string | null;
  /** @deprecated Remove after all callers use inventory type terminology. */
  selectedCatalogDescription?: string | null;
  /** @deprecated Remove after all callers use inventory type terminology. */
  openCatalogItem?: (catalogRecordId: string, description: string) => void;
  backToInventory: () => void;
}

export interface ItemModalProps {
  item: InventoryItem | null;
  role: UserRole;
  close: () => void;
  save: (payload: InventoryWritePayload, item: InventoryItem | null) => Promise<void>;
  onApiError: (error: unknown) => void;
  onToast?: (toast: ToastMessage) => void;
}

export interface InventoryTypeRequestPageProps {
  role: UserRole;
  onCancel: () => void;
  onRequest: (payload: InventoryTypeRequest, resubmissionId?: string) => Promise<void>;
  requestHistory: InventoryTypeRequestHistoryDto[];
  requestHistoryLoading: boolean;
  requestHistoryError: string;
  onRefreshRequestHistory: () => void;
  onApiError: (error: unknown) => void;
  onToast?: (toast: ToastMessage) => void;
}

export interface InventoryMovementPageProps {
  role: UserRole;
  onCancel: () => void;
  save: (payload: InventoryMovementRequest) => Promise<void>;
  requestWriteOff: (itemId: string, note: string) => Promise<void>;
  onApiError: (error: unknown) => void;
  onToast?: (toast: ToastMessage) => void;
}

export interface StatusBadgeProps {
  status: ItemStatus;
}

export interface NullableStateProps {
  state: ItemState | null;
}

export interface NullableOperationalProps {
  status: OperationalStatus | null;
}
