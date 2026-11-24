export type UserRole = 'reader' | 'almoxarife' | 'adm';

export type ItemStatus = 'active' | 'deactivated' | 'pending' | 'rejected';
export type ItemState = 'novo' | 'bom' | 'regular';
export type OperationalStatus = 'operacional' | 'em-manutencao' | 'inservivel' | 'em-transito';

export type AppUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

export type CatalogRecord = {
  id: string;
  name: string;
  standardizedCode: string | null;
  category: string | null;
  subcategory: string | null;
  description: string | null;
};

export type InventoryItem = {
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

export type InventoryHistoryEntry = {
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

export type PagedResult<T> = {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export type InventoryQuery = {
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

export type InventoryWritePayload = {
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
