import type { UserRole } from '../../../types/domain';
import type { UserPreferencesDto } from './preferences.dto';

/** Profile DTO returned by GET /api/v1/me. */
export interface ApiAppUserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  patente?: string | null;
  unidade?: string | null;
  telefoneContato?: string | null;
  preferences?: UserPreferencesDto;
}
