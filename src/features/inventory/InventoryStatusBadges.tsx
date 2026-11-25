import { Badge } from '../../library';
import type { NullableOperationalProps, NullableStateProps, StatusBadgeProps } from './inventory.types';
import {
  getOperationalStatusClasses,
  getOperationalStatusLabel,
  getStateClasses,
  getStateLabel,
  getStatusClasses,
  getStatusLabel,
} from '../../utils/inventory';

export function StatusBadge({ status }: StatusBadgeProps) {
  return (
    <Badge dot className={getStatusClasses(status)}>
      {getStatusLabel(status)}
    </Badge>
  );
}

export function NullableState({ state }: NullableStateProps) {
  return state ? (
    <Badge className={getStateClasses(state)}>{getStateLabel(state)}</Badge>
  ) : (
    <span className="text-xs text-slate-400">Não informado</span>
  );
}

export function NullableOperational({ status }: NullableOperationalProps) {
  return status ? (
    <Badge className={getOperationalStatusClasses(status)}>
      {getOperationalStatusLabel(status)}
    </Badge>
  ) : (
    <span className="text-xs text-slate-400">Não informado</span>
  );
}
