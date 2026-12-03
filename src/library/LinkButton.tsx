import { AnchorHTMLAttributes, ReactNode } from 'react';
import type { ControlHeight } from './utils/controlHeight';
import { ButtonSize, ButtonVariant, getButtonClasses } from './utils/buttonStyles';

export interface LinkButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  height?: ControlHeight;
  active?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export function LinkButton({
  variant = 'link',
  size = 'md',
  height,
  active = false,
  leftIcon,
  rightIcon,
  className,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <a
      {...props}
      aria-current={active ? 'page' : props['aria-current']}
      className={getButtonClasses({
        variant,
        size,
        height,
        className: `${active ? 'ring-2 ring-[var(--color-focus)]' : ''} ${className ?? ''}`,
      })}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </a>
  );
}
