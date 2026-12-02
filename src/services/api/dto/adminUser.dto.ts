import type { UserRole } from '../../../types/domain';

export interface ManagedUserDto {
  id: string | null;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  profileEnabled: boolean | null;
}

export interface ManagedUserRolePatchDto {
  email: string;
  role: UserRole;
}
