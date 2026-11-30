export const formatDate = (value?: string | null) => {
  if (!value) return 'Não informado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Não informado' : new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
};
export const dash = (value?: string | number | null) => value === null || value === undefined || value === '' ? '—' : String(value);
export const errorText = (error: unknown) => error instanceof Error
  ? error.name === 'ApiResponseValidationError'
    ? 'Não foi possível carregar as informações. Tente novamente em instantes.'
    : error.message
  : 'Não foi possível concluir a solicitação. Tente novamente em instantes.';
