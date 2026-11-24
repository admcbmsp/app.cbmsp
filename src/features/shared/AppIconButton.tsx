import { IconButton as PrimitiveIconButton } from '../../library';
import type { IconButtonProps } from '../../library';

export function AppIconButton({ size = 'sm', ...props }: IconButtonProps) {
  return <PrimitiveIconButton size={size} {...props} />;
}
