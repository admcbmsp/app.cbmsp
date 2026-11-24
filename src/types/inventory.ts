import type { ApiAppUserDto } from './api';
import type { ItemState, ItemStatus, OperationalStatus, InventoryHistoryAction } from './domain';

export type { UserRole, ItemState, ItemStatus, OperationalStatus, InventoryHistoryAction } from './domain';
export { itemStates, itemStatuses, operationalStatuses, operationalStatusLabels, roleLabels, stateLabels, statusLabels } from './domain';
export type { AppPage } from './app';

export enum City {
  EB_HOLAMBRA = 'EB HOLAMBRA',
  EB_ITAPIRA = 'EB ITAPIRA',
  EB_JAGUARIUNA = 'EB JAGUARIÚNA',
  EB_MOGI_GUACU = 'EB MOGI GUAÇU',
  EB_PAULINIA = 'EB PAULÍNIA',
  EB_SA_POSSE = 'EB SA POSSE',
}

export const cityOptions: City[] = Object.values(City);

/** Prototype-only fixture history. Production history DTOs live in types/api. */
export type PrototypeInventoryHistoryEntry = {
  id: string;
  action: InventoryHistoryAction;
  userId: string;
  userName: string;
  timestamp: string;
  summary: string;
  previousStatus?: ItemStatus;
  nextStatus?: ItemStatus;
  previousCity?: City;
  nextCity?: City;
};

/** Prototype-only fixture model. Production inventory DTOs live in types/api. */
export type PrototypeInventoryItem = {
  uuid: string;
  description: string;
  type: string;
  state: ItemState;
  operationalStatus: OperationalStatus;
  valor: number;
  quantidade: number;
  nrPatrimonio: string;
  status: ItemStatus;
  cidade: City;
  lastTimeTouched: string;
  history: PrototypeInventoryHistoryEntry[];
};

export type PrototypeInventoryFormValues = Omit<PrototypeInventoryItem, 'uuid' | 'lastTimeTouched' | 'history'>;

// Backward-compatible names for the existing prototype seed and fixtures.
export type InventoryHistoryEntry = PrototypeInventoryHistoryEntry;
export type InventoryItem = PrototypeInventoryItem;
export type InventoryFormValues = PrototypeInventoryFormValues;
export type AppUser = ApiAppUserDto;
