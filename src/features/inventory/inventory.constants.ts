import type { ColumnKey, InventoryColumn } from './inventory.types';
import type { ItemState, ItemStatus, OperationalStatus } from '../../types/domain';

export const statuses: ItemStatus[] = ['active', 'pending', 'rejected', 'deactivated'];
export const states: ItemState[] = ['novo', 'bom', 'regular'];
export const operationalStatuses: OperationalStatus[] = ['operacional', 'em-manutencao', 'inservivel', 'em-transito'];
export const columns: InventoryColumn[] = [
  { key: 'item', label: 'Item e patrimônio' }, { key: 'uuid', label: 'UUID' }, { key: 'type', label: 'Catálogo' },
  { key: 'sgb', label: 'SGB' }, { key: 'eb', label: 'EB' }, { key: 'internalLocation', label: 'Localização interna' },
  { key: 'state', label: 'Condição' }, { key: 'operationalStatus', label: 'Status operacional' },
  { key: 'quantidade', label: 'Quantidade visível' }, { key: 'valor', label: 'Valor' },
  { key: 'status', label: 'Status administrativo' }, { key: 'lastTimeTouched', label: 'Última movimentação' },
];
export const defaultColumns: ColumnKey[] = ['item', 'type', 'sgb', 'eb', 'operationalStatus', 'status', 'lastTimeTouched'];
