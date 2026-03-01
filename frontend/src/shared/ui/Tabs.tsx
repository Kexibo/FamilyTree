import { cn } from '../utils/cn';

interface TabsProps {
  value: string;
  onChange: (value: string) => void;
  items: Array<{ value: string; label: string }>;
}

export const Tabs = ({ value, onChange, items }: TabsProps) => {
  return (
    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange(item.value)}
          className={cn(
            'rounded-lg px-3 py-2 text-xs font-semibold transition',
            value === item.value
              ? 'bg-white text-slate-900 shadow dark:bg-slate-700 dark:text-slate-100'
              : 'text-slate-500 hover:bg-white/60 hover:text-slate-700 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-slate-100'
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
};
