import type {
  ApiAppUserDto as AppUser,
  InventoryItemDto as InventoryItem,
  InventoryMovementRequestDto as InventoryMovementRequest,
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
  | 'quantidade'
  | 'valor'
  | 'status'
  | 'lastTimeTouched';

export type InventoryGroupColumnKey = 'description' | 'total' | `operational:${OperationalStatus}` | `status:${ItemStatus}`;

export interface InventoryColumn {
  key: ColumnKey;
  label: string;
}

export interface InventoryFormState {
  description: string;
  specification: string;
  origin: string;
  acquisitionDate: string;
  manufactureDate: string;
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
  /** @deprecated Unit approvals moved to master type requests. */
  approve?: (item: InventoryItem) => void;
  /** @deprecated Unit approvals moved to master type requests. */
  reject?: (item: InventoryItem) => void;
  /** Navigates to the stock movement page (entry, exit, transfer). */
  create: () => void;
  /** Navigates to the master inventory type request page. */
  createType?: () => void;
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
  onCancel: () => void;
  onRequest: (payload: InventoryTypeRequest) => Promise<void>;
  onApiError: (error: unknown) => void;
  onToast?: (toast: ToastMessage) => void;
}

export interface InventoryMovementPageProps {
  role: UserRole;
  onCancel: () => void;
  save: (payload: InventoryMovementRequest) => Promise<void>;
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
