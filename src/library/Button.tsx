import { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './utils/cn';
import type { ControlHeight } from './utils/controlHeight';
import { ButtonSize, ButtonVariant, getButtonClasses } from './utils/buttonStyles';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  height?: ControlHeight;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

function LoadingSpinner() {
  return <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}

export function Button({
  variant = 'primary',
  size = 'md',
  height,
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={getButtonClasses({ variant, size, height, fullWidth, className })}
    >
      {loading ? <LoadingSpinner /> : leftIcon}
      <span className={cn('inline-flex items-center gap-2', loading && 'opacity-90')}>{children}</span>
      {!loading && rightIcon}
    </button>
  );
}
