import type { NullableOperationalProps, NullableStateProps, StatusBadgeProps } from './inventory.types';
import type { ItemState, ItemStatus, OperationalStatus } from '../../types/domain';
import {
  getOperationalStatusLabel,
  getStateLabel,
  getStatusLabel,
} from '../../utils/inventory';

type InventoryBadgeTone = 'primary' | 'success' | 'warning' | 'error' | 'neutral';

const statusTones: Record<ItemStatus, InventoryBadgeTone> = {
  active: 'success',
  pending: 'warning',
  rejected: 'error',
  deactivated: 'neutral',
};

const stateTones: Record<ItemState, InventoryBadgeTone> = {
  novo: 'primary',
  bom: 'success',
  regular: 'warning',
};

const operationalStatusTones: Record<OperationalStatus, InventoryBadgeTone> = {
  operacional: 'success',
  'em-manutencao': 'warning',
  inservivel: 'error',
  'em-transito': 'primary',
};

interface InventoryStatusBadgeProps {
  label: string;
  tone: InventoryBadgeTone;
  dot?: boolean;
}

export function InventoryStatusBadge({ label, tone, dot = false }: InventoryStatusBadgeProps) {
  return (
    <span className={`inventory-badge inventory-badge--${tone} inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-semibold ring-1 ring-inset`}>
      {dot && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />}
      {label}
    </span>
  );
}

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <InventoryStatusBadge label={getStatusLabel(status)} tone={statusTones[status]} dot />
  );
}

export function NullableState({ state }: NullableStateProps) {
  return state ? (
    <InventoryStatusBadge label={getStateLabel(state)} tone={stateTones[state]} />
  ) : (
    <span className="text-xs text-slate-400">Não informado</span>
  );
}

export function NullableOperational({ status }: NullableOperationalProps) {
  return status ? (
    <InventoryStatusBadge label={getOperationalStatusLabel(status)} tone={operationalStatusTones[status]} />
  ) : (
    <span className="text-xs text-slate-400">Não informado</span>
  );
}
