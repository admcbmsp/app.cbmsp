import type {
  ApiAppUserDto as AppUser,
  InventoryHistoryEntryDto as InventoryHistoryEntry,
  InventoryItemDto as InventoryItem,
  InventoryWritePayloadDto as InventoryWritePayload,
} from './services/api/dto';
import type { AppPage } from './types/app';
import type { ItemState, ItemStatus, OperationalStatus, UserRole } from './types/domain';

export interface ToastMessage {
  message: string;
  tone: 'success' | 'info';
}

export type Toast = ToastMessage | null;

export interface AuthMessageDetails {
  text: string;
  tone: 'error' | 'info';
}

export type AuthMessage = AuthMessageDetails | null;

export type ColumnKey =
  | 'item'
  | 'uuid'
  | 'type'
  | 'sgb'
  | 'eb'
  | 'internalLocation'
  | 'state'
  | 'operationalStatus'
  | 'quantidade'
  | 'valor'
  | 'status'
  | 'lastTimeTouched';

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
  sgb: string;
  eb: string;
  internalLocation: string;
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

export interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onSignUp: (name: string, email: string, password: string) => Promise<void>;
  message: AuthMessage;
  busy: boolean;
}

export interface DashboardProps {
  user: AppUser;
  items: InventoryItem[];
  loading: boolean;
  navigate: (page: AppPage) => void;
  openHistory: (item: InventoryItem) => void;
  approve: (item: InventoryItem) => void;
  reject: (item: InventoryItem) => void;
  create: () => void;
}

export interface InventoryPageProps {
  user: AppUser;
  refreshKey: number;
  onError: (error: unknown) => void;
  openHistory: (item: InventoryItem) => void;
  edit: (item: InventoryItem) => void;
  approve: (item: InventoryItem) => void;
  reject: (item: InventoryItem) => void;
  create: () => void;
  exportPage: (items: InventoryItem[], keys: ColumnKey[]) => void;
}

export interface HistoryDrawerProps {
  item: InventoryItem | null;
  entries: InventoryHistoryEntry[];
  loading: boolean;
  error: string;
  close: () => void;
}

export interface ItemModalProps {
  item: InventoryItem | null;
  role: UserRole;
  close: () => void;
  save: (payload: InventoryWritePayload, item: InventoryItem | null) => Promise<void>;
  onApiError: (error: unknown) => void;
}

export interface ExportModalProps {
  count: number;
  close: () => void;
  exportAs: (format: 'csv' | 'pdf') => void;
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

export interface AuthErrorShape {
  status?: number;
}
