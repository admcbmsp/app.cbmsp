import type {
  ApiAppUserDto as AppUser,
  InventoryItemDto as InventoryItem,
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
  catalogRecordId: string;
  description: string;
  brand: string;
  model: string;
  specification: string;
  origin: string;
  acquisitionDate: string;
  manufactureDate: string;
  state: ItemState | '';
  operationalStatus: OperationalStatus | '';
  valor: string;
  nrPatrimonio: string;
  locationEntityId: string;
  status: ItemStatus;
}

export interface CreateInventoryModalState {
  mode: 'create';
}

export interface EditInventoryModalState {
  mode: 'edit';
  item: InventoryItem;
}

export type InventoryModalState = CreateInventoryModalState | EditInventoryModalState | null;

export interface InventoryPageProps {
  user: AppUser;
  preferences: UserPreferencesDto;
  savePreferences: (patch: UserPreferencesPatchDto) => Promise<UserPreferencesDto>;
  refreshKey: number;
  onError: (error: unknown) => void;
  openHistory: (item: InventoryItem) => void;
  edit: (item: InventoryItem) => void;
  approve: (item: InventoryItem) => void;
  reject: (item: InventoryItem) => void;
  create: () => void;
  exportPage: (items: InventoryItem[], keys: ColumnKey[]) => void;
  selectedCatalogRecordId: string | null;
  selectedCatalogDescription: string | null;
  openCatalogItem: (catalogRecordId: string, description: string) => void;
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

export interface StatusBadgeProps {
  status: ItemStatus;
}

export interface NullableStateProps {
  state: ItemState | null;
}

export interface NullableOperationalProps {
  status: OperationalStatus | null;
}
