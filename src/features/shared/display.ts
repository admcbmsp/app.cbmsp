export const formatDate = (value?: string | null) => {
  if (!value) return 'Não informado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Não informado' : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
};
export const dash = (value?: string | number | null) => value === null || value === undefined || value === '' ? '—' : String(value);
export const errorText = (error: unknown) => error instanceof Error ? error.message : 'Não foi possível concluir a solicitação.';
