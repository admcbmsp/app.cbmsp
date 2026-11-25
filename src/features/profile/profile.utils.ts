import type { ApiAppUserDto } from '../../services/api/dto';

export const isAppProfileReady = (
  profile: Pick<ApiAppUserDto, 'name' | 'patente' | 'unidade' | 'telefoneContato'>,
) => {
  const nameParts = profile.name.trim().split(/\s+/).filter(Boolean);
  const requiredValues = [profile.patente, profile.unidade, profile.telefoneContato];

  return nameParts.length >= 2
    && requiredValues.every((value) => typeof value === 'string' && value.trim().length > 0);
};
