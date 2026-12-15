export interface Sort {
  key: string;
  dir: 1 | -1;
}

/** Returns a sorted copy. Text is compared in Spanish, empty values go last. */
export function sortRows<T>(
  rows: T[],
  sort: Sort | null,
  value: (row: T, key: string) => string | number | null | undefined,
): T[] {
  if (!sort) return rows;
  const isEmpty = (v: unknown) => v === null || v === undefined || v === '';

  return [...rows].sort((rowA, rowB) => {
    const a = value(rowA, sort.key);
    const b = value(rowB, sort.key);
    if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(a)) - Number(isEmpty(b));
    const order =
      typeof a === 'number' && typeof b === 'number'
        ? a - b
        : `${a}`.localeCompare(`${b}`, 'es', { numeric: true });
    return order * sort.dir;
  });
}

/** Lowercase and without accents, so "camara" finds "Cámara". */
export function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Today as "YYYY-MM-DD" in local time. */
export function today(): string {
  return new Date().toLocaleDateString('sv');
}
