import type { InputHTMLAttributes } from 'react';

import { cn } from '../utils/cn';

type Props = InputHTMLAttributes<HTMLInputElement>;

export const Input = ({ className, ...props }: Props) => (
  <input
    className={cn(
      'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-sky-600 focus:ring-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-sky-400 dark:focus:ring-sky-400',
      className
    )}
    {...props}
  />
);
