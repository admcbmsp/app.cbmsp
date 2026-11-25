export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  message: string;
  tone: ToastTone;
}

export type Toast = ToastMessage | null;
