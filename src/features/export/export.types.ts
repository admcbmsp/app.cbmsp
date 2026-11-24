export interface ExportModalProps {
  count: number;
  close: () => void;
  exportAs: (format: 'csv' | 'pdf') => void;
}
