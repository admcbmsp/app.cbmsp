import type { ItemState, ItemStatus, OperationalStatus, InventoryHistoryAction } from '../../types/domain';

export enum City {
  EB_HOLAMBRA = 'EB HOLAMBRA',
  EB_ITAPIRA = 'EB ITAPIRA',
  EB_JAGUARIUNA = 'EB JAGUARIÚNA',
  EB_MOGI_GUACU = 'EB MOGI GUAÇU',
  EB_PAULINIA = 'EB PAULÍNIA',
  EB_SA_POSSE = 'EB SA POSSE',
}

export const cityOptions: City[] = Object.values(City);

/** History shape used only by the legacy prototype seed. */
export interface PrototypeInventoryHistoryEntry {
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
}

/** Inventory shape used only by the legacy prototype seed. */
export interface PrototypeInventoryItem {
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
}

export interface PrototypeInventoryFormValues extends Omit<PrototypeInventoryItem, 'uuid' | 'lastTimeTouched' | 'history'> {}
