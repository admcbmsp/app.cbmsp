import type { ApiAppUserDto } from '../../services/api/dto';
import type { ControlHeight } from '../../library/utils/controlHeight';

export interface ProfileFormValues {
  firstName: string;
  lastName: string;
  patente: string;
  unidade: string;
  telefoneContato: string;
}

export interface ProfilePageProps {
  user: ApiAppUserDto;
  saving: boolean;
  onSave: (values: ProfileFormValues) => Promise<void>;
  onApiError: (error: unknown) => void;
}

export interface ProfileUnitSelectProps {
  value: string;
  disabled: boolean;
  error?: string;
  onChange: (value: string) => void;
  onSelectionPendingChange: (pending: boolean) => void;
  onApiError: (error: unknown) => void;
  id?: string;
  label?: string;
  className?: string;
  height?: ControlHeight;
  showSearchIcon?: boolean;
  required?: boolean;
  placeholder?: string;
}
