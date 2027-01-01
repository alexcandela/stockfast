import { saleOf as sale } from '../../../testing/sales';
import { huntList, earnAt, maxPay } from './hunt';
import { models, months } from './insights';
import { budgetOptions, costTiers, habits, NO_CHANGE, snowball, whatIf } from './simulator';
import { groupStats } from './stats';
import { defaultYear, salesYears, sellerStyle, yearSummary } from './year';

const none = new Set<string>();

describe('whatIf', () => {
  // 40 pairs that leave 8 € each, and 10 shirts that leave 1 €
  const products = groupStats([sale('Zapatilla', 40, 11, 20), sale('Camiseta', 10, 8, 10)], [], 'product');

  it('changes nothing by default', () => {
    const r = whatIf(products, NO_CHANGE, null, none);
    expect(r.before).toBe(330);
    expect(r.after).toBe(330);
    expect(r.spare).toBeNull();
  });

  it('tells how many sales a higher price lets you lose', () => {
    const r = whatIf(products, { ...NO_CHANGE, price: 2 }, 'zapatilla', none);
    expect(r.after).toBe(410);
    expect(r.spare).toBe(8);
    expect(r.scopeUnits).toBe(40);
  });

  it('asks for more sales when each one leaves less', () => {
    const r = whatIf(products, { ...NO_CHANGE, price: -3 }, 'zapatilla', none);
    expect(r.spare).toBe(-24);
    expect(whatIf(products, { ...NO_CHANGE, price: -9 }, 'zapatilla', none).spare).toBeNull();
  });

  it('applies the sales you think you would lose', () => {
    expect(whatIf(products, { ...NO_CHANGE, price: 2, volume: -20 }, 'zapatilla', none).after).toBeCloseTo(330);
  });

  it('never makes a cost negative', () => {
    expect(whatIf(products, { ...NO_CHANGE, shipping: -5 }, null, none).after).toBe(380);
  });

  it('frees the money of what you stop buying', () => {
    const r = whatIf(products, NO_CHANGE, null, new Set(['camiseta']));
    expect(r.after).toBe(320);
    expect(r.freed).toBe(90);
    expect(r.reinvested).toBeCloseTo(60);
  });
});

describe('budgetOptions', () => {
  const sales = [
    ...Array.from({ length: 4 }, () => sale('Barato', 1, 9, 16)),
    ...Array.from({ length: 4 }, () => sale('Caro', 1, 49, 80)),
  ];
  const tiers = costTiers(sales);

  it('spends the same money on each range', () => {
    const [cheap, dear] = budgetOptions(tiers, 120, 0);
    expect([cheap.units, cheap.profit, cheap.toRecover]).toEqual([12, 72, 8]);
    expect([dear.units, dear.profit, dear.spare]).toEqual([2, 60, 20]);
  });

  it('takes the unsold units off', () => {
    expect(budgetOptions(tiers, 120, 50)[1].profit).toBe(-20);
  });

  it('buys nothing when the money does not reach', () => {
    expect(budgetOptions(tiers, 30, 0)[1]).toEqual(jasmine.objectContaining({ units: 0, profit: 0 }));
  });
});

describe('snowball', () => {
  const input = { start: 100, rate: 0.5, turnover: 1, reinvest: 1, maxUnits: 100, unitCost: 10, months: 2 };

  it('grows on its own profit', () => {
    expect(snowball(input).map((p) => p.working)).toEqual([100, 150, 225]);
  });

  it('keeps what is not reinvested', () => {
    const last = snowball({ ...input, reinvest: 0 })[2];
    expect([last.working, last.pocket]).toEqual([100, 100]);
  });

  it('stops growing at the sales you can make', () => {
    const points = snowball({ ...input, maxUnits: 12 });
    expect(points.map((p) => p.capped)).toEqual([false, false, true]);
    expect(points[2].profit).toBe(60);
  });

  it('starts from your own sales', () => {
    const own = habits([sale('A', 2, 9, 15, '2026-01-05'), sale('A', 3, 9, 15, '2026-02-05')])!;
    expect([own.rate, own.unitCost, own.bestMonthUnits]).toEqual([0.5, 10, 3]);
    expect(habits([])).toBeNull();
  });
});

describe('hunt list', () => {
  const sold = groupStats([sale('Gorra', 1, 5, 20), sale('Gorra', 1, 5, 30)], [], 'product');
  const list = huntList(models(sold), [
    { name: 'gorra', price: 99 },
    { name: 'Bolso', price: 40 },
  ]);
  const rules = { wanted: 8, shipping: 2, careful: false };

  it('keeps your real price over the one written down', () => {
    expect(list.map((prey) => [prey.name, prey.avg])).toEqual([['Bolso', 40], ['Gorra', 25]]);
  });

  it('works out the most to pay and what an offer leaves', () => {
    expect(maxPay(list[1], rules)).toBe(15);
    expect(maxPay(list[1], { ...rules, careful: true })).toBe(10);
    expect(earnAt(list[1], rules, 12)).toBe(11);
  });
});

describe('year summary', () => {
  const sales = [
    sale('Gorra', 2, 5, 20, '2026-03-01'),
    sale('Bolso', 1, 10, 41, '2026-07-10'),
    sale('Gorra', 1, 5, 16, '2025-07-10'),
  ];

  it('sums up one year and compares it with the one before', () => {
    const s = yearSummary(sales, 2026);
    expect([s.units, s.revenue, s.benefit, s.previous]).toEqual([3, 81, 58, 10]);
    expect(s.bestMonth?.label).toBe('Jul');
    expect([s.podium[0].name, s.bestSale?.benefit, s.bestDay?.units]).toEqual(['Bolso', 30, 2]);
    expect(yearSummary(sales, 2025).previous).toBeNull();
  });

  it('names how you sell from the sales themselves', () => {
    const at = (category: number, month: number, quantity = 1) => {
      const item = sale('X', quantity, 5, 20, `2026-${`${month}`.padStart(2, '0')}-01`);
      item.product = { ...item.product, category_id: category };
      return item;
    };
    const style = (items: ReturnType<typeof at>[]) => sellerStyle(items, months(items))?.name;
    expect(style([at(3, 1, 3), at(1, 2)])).toBe('Especialista');
    expect(style([at(1, 1, 2), at(2, 1, 2), at(3, 2), at(4, 3)])).toBe('A rachas');
    expect(style(Array.from({ length: 12 }, (_, i) => at((i % 3) + 1, i + 1)))).toBe('Constante');
    expect(style([1, 2, 3, 4].map((n) => at(n, n)))).toBe('Todoterreno');
    expect(style([at(1, 1), at(2, 2)])).toBe('Paso a paso');
    expect(sellerStyle([], months([]))).toBeNull();
  });

  it('opens on the last finished year', () => {
    expect(defaultYear(salesYears(sales), 2026)).toBe(2025);
    expect(defaultYear([2026], 2026)).toBe(2026);
    expect(defaultYear([], 2026)).toBeNull();
  });
});
