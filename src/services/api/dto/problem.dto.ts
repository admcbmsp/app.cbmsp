/** Validation detail returned in an RFC 7807 style API problem response. */
export interface ApiFieldErrorDto {
  field: string;
  message: string;
}

/** Error DTO returned by the API for unsuccessful requests. */
export interface ApiProblemDto {
  title?: string;
  detail?: string;
  code?: string;
  errors?: ApiFieldErrorDto[];
  details?: Record<string, unknown>;
}
