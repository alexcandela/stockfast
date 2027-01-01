const pad = (n: number) => `${n}`.padStart(2, '0');

/** Period before "YYYY-MM" or "YYYY". Null for "total", which has nothing before. */
export function previousPeriod(filter: string): string | null {
  if (filter === 'total') return null;
  const [year, month] = filter.split('-').map(Number);
  if (!month) return `${year - 1}`;
  return month === 1 ? `${year - 1}-12` : `${year}-${pad(month - 1)}`;
}
