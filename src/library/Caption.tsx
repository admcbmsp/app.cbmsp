import { HTMLAttributes } from 'react';
import { cn } from './utils/cn';

export interface CaptionProps extends HTMLAttributes<HTMLSpanElement> {}

export function Caption({ className, ...props }: CaptionProps) {
  return <span {...props} className={cn('text-xs leading-5 text-slate-400', className)} />;
}
