import type { UserRole } from '../../../types/domain';

/** Profile DTO returned by GET /api/v1/me. */
export interface ApiAppUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}
