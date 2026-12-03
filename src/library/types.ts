import type { ReactNode } from 'react';
import type { ControlHeight } from './utils/controlHeight';

export interface FieldMetaProps {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  id?: string;
  fieldClassName?: string;
}

export interface ControlHeightProps {
  height?: ControlHeight;
}
