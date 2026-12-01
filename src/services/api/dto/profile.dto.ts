/**
 * Editable self-profile fields accepted by PATCH /api/v1/me.
 * The endpoint returns the updated ApiAppUserDto; email and role remain server-managed.
 * Rank, unit, and phone may start null but cannot be cleared after being populated.
 */
export interface UserProfilePatchDto {
  name: string;
  patente: string | null;
  /** Unit name only, e.g. "Holambra". */
  unidade: string | null;
  telefoneContato: string | null;
}

/** Search result for GET /api/v1/inventory/locations/units. */
export interface ProfileUnitOptionDto {
  name: string;
}
