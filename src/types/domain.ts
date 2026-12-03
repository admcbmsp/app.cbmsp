/** Shared business vocabulary used by API DTOs and the prototype fixtures. */
export type UserRole = 'reader' | 'almoxarife' | 'adm';

export type ItemStatus = 'active' | 'deactivated' | 'pending' | 'rejected';

export type ItemState = 'novo' | 'bom' | 'regular';

export type OperationalStatus = 'operacional' | 'em-manutencao' | 'inservivel' | 'em-transito';

export type InventoryHistoryAction = 'created' | 'edited' | 'approved' | 'rejected' | 'moved' | 'deactivated';

export const roleLabels: Record<UserRole, string> = {
  reader: 'Consulta',
  almoxarife: 'Almoxarife',
  adm: 'Administrador',
};

export const statusLabels: Record<ItemStatus, string> = {
  active: 'Ativo',
  deactivated: 'Inativo',
  pending: 'Aguardando aprovação',
  rejected: 'Não aprovado',
};

export const stateLabels: Record<ItemState, string> = {
  novo: 'Novo',
  bom: 'Bom',
  regular: 'Regular',
};

export const operationalStatusLabels: Record<OperationalStatus, string> = {
  operacional: 'Operacional',
  'em-manutencao': 'Em manutenção',
  inservivel: 'Fora de uso',
  'em-transito': 'Em trânsito (FMM)',
};

export const itemStates: ItemState[] = ['novo', 'bom', 'regular'];

export const operationalStatuses: OperationalStatus[] = [
  'operacional',
  'em-manutencao',
  'inservivel',
  'em-transito',
];

export const itemStatuses: ItemStatus[] = ['active', 'rejected', 'deactivated'];

export const visibleItemStatusesByRole: Record<UserRole, readonly ItemStatus[]> = {
  reader: ['active'],
  almoxarife: ['active', 'rejected'],
  adm: ['active', 'deactivated', 'rejected'],
};
