/**
 * Editable self-profile fields accepted by PATCH /api/v1/me.
 * The endpoint should return the updated ApiAppUserDto; email and role remain server-managed.
 */
export interface UserProfilePatchDto {
  name: string;
  patente: string | null;
  /** Unit name only, e.g. "Holambra". */
  unidade: string | null;
  telefoneContato: string | null;
}

/** Search result for GET /api/v1/catalog/units. */
export interface ProfileUnitOptionDto {
  name: string;
}
