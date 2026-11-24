export interface ToastMessage {
  message: string;
  tone: 'success' | 'info';
}

export type Toast = ToastMessage | null;
