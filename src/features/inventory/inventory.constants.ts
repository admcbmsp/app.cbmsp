import type { ColumnKey, InventoryColumn, InventoryGroupColumnKey } from './inventory.types';
import type { ItemState, ItemStatus, OperationalStatus } from '../../types/domain';

export const statuses: ItemStatus[] = ['active', 'pending', 'rejected', 'deactivated'];
export const states: ItemState[] = ['novo', 'bom', 'regular'];
export const operationalStatuses: OperationalStatus[] = ['operacional', 'em-manutencao', 'inservivel', 'em-transito'];
export enum InventoryOrigin {
  Estado = 'Estado',
  Prefeitura = 'Prefeitura',
}

export const defaultGroupColumns: InventoryGroupColumnKey[] = [
  'description',
  'total',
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
  { key: 'internalLocation', label: 'Localização' },
  { key: 'state', label: 'Condição' },
  { key: 'operationalStatus', label: 'Situação de uso' },
  { key: 'quantidade', label: 'Quantidade' },
  { key: 'valor', label: 'Valor estimado' },
  { key: 'status', label: 'Situação do cadastro' },
  { key: 'lastTimeTouched', label: 'Última movimentação' },
];

export const defaultColumns: ColumnKey[] = [
  'nrPatrimonio', 'catalogCategory', 'sgb', 'eb', 'state', 'operationalStatus', 'status', 'lastTimeTouched',
];

