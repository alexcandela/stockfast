import { Pipe, PipeTransform } from '@angular/core';

type Numeric = number | string | null | undefined;

// useGrouping 'always' groups 4-digit amounts too (1.234,50), which es-ES skips by default
const number = (decimals: number) =>
  new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: 'always',
  } as unknown as Intl.NumberFormatOptions);

const amount = number(2);
const percent = number(1);

const format = (formatter: Intl.NumberFormat, value: Numeric, unit: string, signed: boolean) => {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  return `${signed && n > 0 ? '+' : ''}${formatter.format(n)} ${unit}`;
};

/** 1234.5 -> "1.234,50 €". With `signed`, positive amounts get a "+". */
@Pipe({ name: 'eur' })
export class EurPipe implements PipeTransform {
  transform(value: Numeric, signed = false): string {
    return format(amount, value, '€', signed);
  }
}

/** 12.34 -> "12,3 %" */
@Pipe({ name: 'pct' })
export class PctPipe implements PipeTransform {
  transform(value: Numeric, signed = false): string {
    return format(percent, value, '%', signed);
  }
}
