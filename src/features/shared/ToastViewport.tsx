import { useEffect } from 'react';
import { Icon } from '../../components/Icon';
import type { IconName } from '../../components/Icon';
import { AppIconButton } from './AppIconButton';
import type { Toast } from './shared.types';

interface ToastViewportProps {
  toast: Toast;
  onDismiss: () => void;
}

const appearances: Record<NonNullable<Toast>['tone'], { icon: IconName; container: string; iconContainer: string; text: string }> = {
  success: {
    icon: 'check',
    container: 'border-emerald-200',
    iconContainer: 'bg-emerald-50 text-emerald-600',
    text: 'text-slate-800',
  },
  info: {
    icon: 'info',
    container: 'border-blue-200',
    iconContainer: 'bg-blue-50 text-blue-700',
    text: 'text-slate-800',
  },
  warning: {
    icon: 'alert-circle',
    container: 'border-amber-200',
    iconContainer: 'bg-amber-50 text-amber-700',
    text: 'text-amber-950',
  },
  error: {
    icon: 'alert-circle',
    container: 'border-red-200',
    iconContainer: 'bg-red-50 text-red-700',
    text: 'text-red-950',
  },
};

export function ToastViewport({ toast, onDismiss }: ToastViewportProps) {
  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(onDismiss, toast.tone === 'error' || toast.tone === 'warning' ? 8000 : 4500);
    return () => window.clearTimeout(timeout);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const appearance = appearances[toast.tone];
  const isAssertive = toast.tone === 'error' || toast.tone === 'warning';

  return (
    <div
      role={isAssertive ? 'alert' : 'status'}
      aria-live={isAssertive ? 'assertive' : 'polite'}
      aria-atomic="true"
      className={['fixed bottom-5 right-5 z-[60] flex max-w-sm items-start gap-3 rounded-2xl border bg-white px-4 py-3 shadow-xl', appearance.container].join(' ')}
    >
      <div className={['flex h-8 w-8 shrink-0 items-center justify-center rounded-full', appearance.iconContainer].join(' ')}>
        <Icon name={appearance.icon} className="h-4 w-4" />
      </div>
      <p className={['flex-1 pt-1 text-sm font-semibold', appearance.text].join(' ')}>{toast.message}</p>
      <AppIconButton label="Fechar mensagem" onClick={onDismiss}>
        <Icon name="close" className="h-4 w-4" />
      </AppIconButton>
    </div>
  );
}
