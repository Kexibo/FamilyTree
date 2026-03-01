export const formatDate = (isoDate: string | null): string => {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ru-RU');
};

const diffYears = (from: Date, to: Date): number => {
  let years = to.getFullYear() - from.getFullYear();
  const m = to.getMonth() - from.getMonth();
  if (m < 0 || (m === 0 && to.getDate() < from.getDate())) {
    years -= 1;
  }
  return Math.max(years, 0);
};

export const calcAge = (birthDate: string | null, deathDate: string | null): number | null => {
  if (!birthDate) return null;

  const from = new Date(birthDate);
  if (Number.isNaN(from.getTime())) return null;

  const to = deathDate ? new Date(deathDate) : new Date();
  if (Number.isNaN(to.getTime())) return null;

  return diffYears(from, to);
};

export const fullName = (parts: {
  first_name: string;
  last_name: string;
  middle_name: string | null;
}): string => {
  return [parts.last_name, parts.first_name, parts.middle_name ?? ''].filter(Boolean).join(' ');
};
