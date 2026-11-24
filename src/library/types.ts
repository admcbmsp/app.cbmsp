import type { ReactNode } from 'react';

export interface FieldMetaProps {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  id?: string;
  fieldClassName?: string;
}
