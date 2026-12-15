import { EurPipe, PctPipe } from './format-pipes';

// The unit goes after a non-breaking space, so it never wraps to the next line
describe('format pipes', () => {
  it('formats euros in Spanish, also when the API sends text', () => {
    const eur = new EurPipe();
    expect(eur.transform(1234.5)).toBe('1.234,50\u00a0€');
    expect(eur.transform('8.22')).toBe('8,22\u00a0€');
    expect(eur.transform(null)).toBe('—');
    expect(eur.transform(5, true)).toBe('+5,00\u00a0€');
    expect(eur.transform(-5, true)).toBe('-5,00\u00a0€');
  });

  it('formats percentages', () => {
    expect(new PctPipe().transform(12.34)).toBe('12,3\u00a0%');
  });
});
