import type { PropsWithChildren } from 'react';

import { cn } from '../utils/cn';

type Props = PropsWithChildren<{ className?: string }>;

export const Card = ({ children, className }: Props) => (
  <div className={cn('rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900', className)}>{children}</div>
);
