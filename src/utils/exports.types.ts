export interface ExportColumn<TRow> {
  key: string;
  label: string;
  getValue: (row: TRow) => string;
}
