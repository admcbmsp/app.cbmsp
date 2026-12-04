import type { ColumnKey, InventoryColumn, InventoryGroupColumnKey } from './inventory.types';
import type { InventoryTypeStatus, ItemState, ItemStatus, OperationalStatus } from '../../types/domain';

export const statuses: ItemStatus[] = ['active', 'pending', 'rejected', 'written_off'];
export const inventoryTypeStatuses: InventoryTypeStatus[] = ['active', 'inactive', 'pending', 'rejected'];
export const states: ItemState[] = ['novo', 'bom', 'regular'];
export const operationalStatuses: OperationalStatus[] = ['operacional', 'em-manutencao', 'inservivel', 'em-transito'];
export enum InventoryOrigin {
  Estado = 'Estado',
  Prefeitura = 'Prefeitura',
}

export const defaultGroupColumns: InventoryGroupColumnKey[] = [
  'description',
  'registrationStatus',
  'total',
  'status:active',
  'status:written_off',
  'status:pending',
  'status:rejected',
  'operational:operacional',
];

export const columns: InventoryColumn[] = [
  { key: 'nrPatrimonio', label: 'Número de patrimônio' },
  { key: 'item', label: 'Descrição do bem' },
  { key: 'uuid', label: 'Código interno' },
  { key: 'type', label: 'Tipo de bem' },
  { key: 'catalogCategory', label: 'Categoria' },
  { key: 'sgb', label: 'SGB' },
  { key: 'eb', label: 'EB' },
  { key: 'internalLocation', label: 'Local' },
  { key: 'state', label: 'Condição' },
  { key: 'operationalStatus', label: 'Situação de uso' },
  { key: 'valor', label: 'Valor estimado' },
  { key: 'status', label: 'Situação do cadastro' },
  { key: 'lastTimeTouched', label: 'Última movimentação' },
];

export const defaultColumns: ColumnKey[] = [
  'nrPatrimonio', 'internalLocation', 'state', 'operationalStatus', 'status',
];

