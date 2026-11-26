import type { ColumnKey, InventoryColumn, InventoryGroupColumnKey } from './inventory.types';
import type { ItemState, ItemStatus, OperationalStatus } from '../../types/domain';

export const statuses: ItemStatus[] = ['active', 'pending', 'rejected', 'deactivated'];
export const states: ItemState[] = ['novo', 'bom', 'regular'];
export const operationalStatuses: OperationalStatus[] = ['operacional', 'em-manutencao', 'inservivel', 'em-transito'];

export const defaultGroupColumns: InventoryGroupColumnKey[] = [
  'description',
  'total',
  'operational:operacional',
];

export const columns: InventoryColumn[] = [
  { key: 'nrPatrimonio', label: 'Número de patrimônio' },
  { key: 'item', label: 'Descrição do bem' },
  { key: 'uuid', label: 'UUID' },
  { key: 'type', label: 'Descrição do cadastro' },
  { key: 'catalogCategory', label: 'Tipo' },
  { key: 'sgb', label: 'SGB' },
  { key: 'eb', label: 'EB' },
  { key: 'internalLocation', label: 'Localização interna' },
  { key: 'state', label: 'Estado' },
  { key: 'operationalStatus', label: 'Operação' },
  { key: 'quantidade', label: 'Quantidade visível' },
  { key: 'valor', label: 'Valor estimado' },
  { key: 'status', label: 'Cadastro' },
  { key: 'lastTimeTouched', label: 'Última movimentação' },
];

export const defaultColumns: ColumnKey[] = [
  'nrPatrimonio', 'catalogCategory', 'sgb', 'eb', 'state', 'operationalStatus', 'status', 'lastTimeTouched',
];

