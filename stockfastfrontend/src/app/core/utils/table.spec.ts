import { normalize, sortRows } from './table';

describe('table utils', () => {
  const rows = [{ v: 'Ñu' }, { v: '' }, { v: 'abeto' }, { v: 'Óscar' }];
  const value = (row: { v: string }) => row.v;

  it('keeps the original order without sort', () => {
    expect(sortRows(rows, null, value)).toBe(rows);
  });

  it('sorts text in Spanish with empty values last in both directions', () => {
    const sorted = (dir: 1 | -1) => sortRows(rows, { key: 'v', dir }, value).map(value);
    expect(sorted(1)).toEqual(['abeto', 'Ñu', 'Óscar', '']);
    expect(sorted(-1)).toEqual(['Óscar', 'Ñu', 'abeto', '']);
  });

  it('sorts numbers as numbers', () => {
    const numbers = sortRows([{ n: 10 }, { n: 9 }, { n: 100 }], { key: 'n', dir: 1 }, (row) => row.n);
    expect(numbers.map((row) => row.n)).toEqual([9, 10, 100]);
  });

  it('ignores case and accents when searching', () => {
    expect(normalize(' Cámara ')).toBe('camara');
  });
});
