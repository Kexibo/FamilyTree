import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useMemo, useRef, useState } from 'react';

import type { Person } from '../../entities/types';
import { cn } from '../../shared/utils/cn';
import { calcAge, formatDate, fullName } from '../../shared/utils/date';

export type RelativeAction =
  | 'add-father'
  | 'add-mother'
  | 'add-partner'
  | 'add-son'
  | 'add-daughter';

interface PersonCardProps {
  person: Person;
  isSelected: boolean;
  relationBadge?: { label: string; tone: 'blue' | 'pink' | 'violet' | 'amber' };
  onSelect: (personId: number) => void;
  onHover: (personId: number | null) => void;
  onAddRelative: (personId: number, action: RelativeAction) => void;
  onRelationshipLinkStart?: (
    personId: number,
    mode: 'spouse' | 'parent-of-me' | 'child-of-me',
    event: ReactPointerEvent<HTMLButtonElement>
  ) => void;
  onRelationshipLinkEnd?: (personId: number) => void;
  onPointerDown?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp?: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerCancel?: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

const genderAccentMap: Record<Person['gender'], string> = {
  male: 'border-sky-600 bg-sky-50/60',
  female: 'border-rose-500 bg-rose-50/60',
  unknown: 'border-slate-400 bg-slate-100/80'
};

const deathOverlayMap: Record<Person['gender'], string> = {
  male: 'after:bg-sky-900/20',
  female: 'after:bg-rose-900/20',
  unknown: 'after:bg-slate-800/20'
};

const RelButton = ({
  onClick,
  title,
  className,
  onPointerDown,
  onPointerUp,
  onPointerLeave
}: {
  onClick: () => void;
  title: string;
  className?: string;
  onPointerDown?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerLeave?: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}) => (
  <button
    type="button"
    data-interactive="true"
    onClick={onClick}
    onPointerDown={(event) => {
      event.stopPropagation();
      onPointerDown?.(event);
    }}
    onPointerUp={(event) => {
      event.stopPropagation();
      onPointerUp?.(event);
    }}
    onPointerLeave={(event) => {
      event.stopPropagation();
      onPointerLeave?.(event);
    }}
    title={title}
    className={cn(
      'inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/90 text-white shadow-md transition hover:scale-110 hover:shadow-lg',
      className
    )}
  >
    <Plus size={14} />
  </button>
);

export const PersonCard = ({
  person,
  isSelected,
  relationBadge,
  onSelect,
  onHover,
  onAddRelative,
  onRelationshipLinkStart,
  onRelationshipLinkEnd,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel
}: PersonCardProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdModeRef = useRef<'spouse' | 'parent-of-me' | 'child-of-me' | null>(null);
  const isDeceased = Boolean(person.death_date);
  const today = new Date();
  const isBirthdayToday = Boolean(
    person.birth_date &&
      today.getMonth() + 1 === Number(person.birth_date.slice(5, 7)) &&
      today.getDate() === Number(person.birth_date.slice(8, 10))
  );

  const age = useMemo(() => calcAge(person.birth_date, person.death_date), [person.birth_date, person.death_date]);
  const cardTitle = useMemo(() => {
    if (person.gender === 'female' && person.maiden_name && person.maiden_name !== person.last_name) {
      return `${person.last_name} (${person.maiden_name}) ${person.first_name}${person.middle_name ? ` ${person.middle_name}` : ''}`;
    }
    return fullName(person);
  }, [person]);

  return (
    <motion.div
      animate={{ opacity: 1, scale: isSelected ? 1.02 : 1 }}
      transition={{ type: 'spring', stiffness: 220, damping: 24 }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(event) => event.preventDefault()}
      onMouseEnter={() => {
        setIsHovered(true);
        onHover(person.id);
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        onHover(null);
      }}
      onClick={() => onSelect(person.id)}
      data-testid="person-card"
      data-person-id={person.id}
      className={cn(
        'relative h-36 w-56 cursor-grab rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 shadow-sm transition hover:shadow-md active:cursor-grabbing dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
        genderAccentMap[person.gender],
        isSelected && 'ring-2 ring-sky-500 dark:ring-sky-400',
        isDeceased && 'grayscale',
        isDeceased && 'after:pointer-events-none after:absolute after:inset-0 after:z-0 after:rounded-2xl',
        isDeceased && deathOverlayMap[person.gender]
      )}
    >
      {isBirthdayToday ? (
        <div className="pointer-events-none absolute -top-3 left-5 z-30 h-0 w-0 border-l-[10px] border-r-[10px] border-b-[18px] border-l-transparent border-r-transparent border-b-amber-500 drop-shadow">
          <span className="absolute left-[-2px] top-[18px] h-1 w-1 rounded-full bg-amber-300" />
        </div>
      ) : null}
      <div className="relative z-10">
        {relationBadge ? (
          <span
            className={cn(
              'absolute -right-1 -top-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white',
              relationBadge.tone === 'blue' && 'bg-sky-500',
              relationBadge.tone === 'pink' && 'bg-pink-500',
              relationBadge.tone === 'violet' && 'bg-violet-500',
              relationBadge.tone === 'amber' && 'bg-amber-500'
            )}
          >
            {relationBadge.label}
          </span>
        ) : null}
        <h3 className="line-clamp-2 font-display text-base font-semibold leading-tight">{cardTitle}</h3>
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          {formatDate(person.birth_date)} - {person.death_date ? formatDate(person.death_date) : 'по н.в.'}
        </p>
        <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-200">Возраст: {age !== null ? `(${age})` : '(—)'}</p>
      </div>

      <motion.div
        initial={false}
        animate={{ opacity: isHovered ? 1 : 0, y: isHovered ? 0 : 6 }}
        transition={{ duration: 0.16 }}
        className="pointer-events-none absolute inset-0 z-20"
      >
        <div className="pointer-events-auto absolute -top-4 left-1/2 flex -translate-x-1/2 gap-3">
          <RelButton
            title="Добавить отца"
            onClick={() => onAddRelative(person.id, 'add-father')}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              holdModeRef.current = null;
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = window.setTimeout(() => {
                holdModeRef.current = 'parent-of-me';
                onRelationshipLinkStart?.(person.id, 'parent-of-me', event);
              }, 220);
            }}
            onPointerUp={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
              onRelationshipLinkEnd?.(person.id);
            }}
            onPointerLeave={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }}
            className="bg-sky-500 hover:bg-sky-400"
          />
          <RelButton
            title="Добавить мать"
            onClick={() => onAddRelative(person.id, 'add-mother')}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              holdModeRef.current = null;
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = window.setTimeout(() => {
                holdModeRef.current = 'parent-of-me';
                onRelationshipLinkStart?.(person.id, 'parent-of-me', event);
              }, 220);
            }}
            onPointerUp={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
              onRelationshipLinkEnd?.(person.id);
            }}
            onPointerLeave={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }}
            className="bg-rose-500 hover:bg-rose-400"
          />
        </div>

        <div className="pointer-events-auto absolute -right-4 top-1/2 -translate-y-1/2">
          <button
            type="button"
            data-interactive="true"
            title="Добавить партнёра / бывшего"
            onClick={() => {
              if (holdModeRef.current === 'spouse') {
                holdModeRef.current = null;
                return;
              }
              onAddRelative(person.id, 'add-partner');
            }}
            onPointerDown={(event) => {
              event.stopPropagation();
              if (event.button !== 0) return;
              holdModeRef.current = null;
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = window.setTimeout(() => {
                holdModeRef.current = 'spouse';
                onRelationshipLinkStart?.(person.id, 'spouse', event);
              }, 220);
            }}
            onPointerUp={(event) => {
              event.stopPropagation();
              if (holdTimerRef.current) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
              onRelationshipLinkEnd?.(person.id);
            }}
            onPointerLeave={(event) => {
              event.stopPropagation();
              if (holdTimerRef.current) {
                window.clearTimeout(holdTimerRef.current);
                holdTimerRef.current = null;
              }
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/90 bg-amber-500 text-white shadow-md transition hover:scale-110 hover:bg-amber-400 hover:shadow-lg"
          >
            <Plus size={14} />
          </button>
        </div>

        <div className="pointer-events-auto absolute -bottom-4 left-1/2 flex -translate-x-1/2 gap-3">
          <RelButton
            title="Добавить сына"
            onClick={() => onAddRelative(person.id, 'add-son')}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              holdModeRef.current = null;
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = window.setTimeout(() => {
                holdModeRef.current = 'child-of-me';
                onRelationshipLinkStart?.(person.id, 'child-of-me', event);
              }, 220);
            }}
            onPointerUp={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
              onRelationshipLinkEnd?.(person.id);
            }}
            onPointerLeave={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }}
            className="bg-sky-500 hover:bg-sky-400"
          />
          <RelButton
            title="Добавить дочь"
            onClick={() => onAddRelative(person.id, 'add-daughter')}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              holdModeRef.current = null;
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = window.setTimeout(() => {
                holdModeRef.current = 'child-of-me';
                onRelationshipLinkStart?.(person.id, 'child-of-me', event);
              }, 220);
            }}
            onPointerUp={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
              onRelationshipLinkEnd?.(person.id);
            }}
            onPointerLeave={() => {
              if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }}
            className="bg-rose-500 hover:bg-rose-400"
          />
        </div>
      </motion.div>
    </motion.div>
  );
};
