import { AsyncSearchSelect } from '../../library';
import { searchProfileUnits } from '../../services/api';
import type { ProfileUnitOptionDto } from '../../services/api/dto';
import { errorText } from '../shared/display';
import type { ProfileUnitSelectProps } from './profile.types';

async function searchUnits(query: string, { signal }: { signal: AbortSignal }): Promise<ProfileUnitOptionDto[]> {
  const result = await searchProfileUnits(query, { signal });
  const uniqueOptions = new Map<string, ProfileUnitOptionDto>();
  result.items.forEach((option) => {
    const name = option.name.trim();
    const key = name.toLocaleLowerCase('pt-BR');
    if (name && !uniqueOptions.has(key)) uniqueOptions.set(key, { name });
  });
  return Array.from(uniqueOptions.values());
}

export function ProfileUnitSelect({
  value,
  disabled,
  error,
  onChange,
  onSelectionPendingChange,
  onApiError,
  id = 'profile-unit',
  label = 'Unidade',
  className = 'relative sm:col-span-2',
  height,
  showSearchIcon = false,
  required = true,
  placeholder = 'Digite o nome da unidade',
}: ProfileUnitSelectProps) {
  return (
    <AsyncSearchSelect
      id={id}
      label={label}
      height={height}
      showSearchIcon={showSearchIcon}
      value={value}
      disabled={disabled}
      error={error}
      onChange={onChange}
      onSelectionPendingChange={onSelectionPendingChange}
      onApiError={onApiError}
      formatSearchError={errorText}
      search={searchUnits}
      getOptionLabel={(option) => option.name}
      className={className}
      required={required}
      placeholder={placeholder}
      searchingMessage="Buscando unidades…"
      noResultsMessage="Nenhuma unidade encontrada."
      resultsLabel="Unidades encontradas"
    />
  );
}
