import { previousPeriod } from './period';

describe('previousPeriod', () => {
  it('goes back one month or one year', () => {
    expect(previousPeriod('2026-12')).toBe('2026-11');
    expect(previousPeriod('2027-01')).toBe('2026-12');
    expect(previousPeriod('2026')).toBe('2025');
    expect(previousPeriod('total')).toBeNull();
  });
});
