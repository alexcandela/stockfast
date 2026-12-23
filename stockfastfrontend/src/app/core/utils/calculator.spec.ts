import { Venta } from '../interfaces/venta';
import { calculate, productHistory, splitPrice } from './calculator';

const sale = (name: string, price: number, quantity: number, bought: string, sold: string, category = 3) =>
  ({
    product: { name, category_id: category, purchase: { purchase_date: bought } },
    sale_price: `${price}`,
    quantity,
    sale_date: sold,
  }) as unknown as Venta;

describe('calculator', () => {
  const sales = [
    sale('New Balance 560 Blancas', 60, 2, '2026-01-01', '2026-01-11'),
    sale('New Balance 560 Negras', 80, 1, '2026-01-01', '2026-01-31'),
    sale('New Balance 9060 Grises', 100, 1, '2026-02-01', '2026-02-05'),
    sale('Camiseta', 15, 1, '2026-02-01', '2026-03-03', 2),
  ];

  it('uses the sales of the same product first', () => {
    const history = productHistory('new balance 560 blancas', sales);
    expect(history.source).toBe('name');
    expect(history.units).toBe(2);
    expect(history.avg).toBe(60);
    expect(history.categoryId).toBe(3);
  });

  it('falls back to products that start the same way', () => {
    const history = productHistory('New Balance 560 Verdes', sales);
    expect(history.source).toBe('model');
    expect(history.match).toBe('New Balance 560');
    expect(history.units).toBe(3);
    expect(history.low).toBe(60);
    expect(history.high).toBe(80);
    expect(history.avg).toBeCloseTo(66.67, 2);
    expect(productHistory('New Balance 327', sales).match).toBe('New Balance');
  });

  it('never matches on one word of a longer name', () => {
    expect(productHistory('New Era Gorra', sales).source).toBe('none');
    expect(productHistory('Camiseta', sales).source).toBe('name');
  });

  const items = [
    { quantity: 2, sale: 60, low: 50 },
    { quantity: 1, sale: 80, low: null },
  ];
  const buy = { price: 140, shipping: 10, fee: 0, packaging: 0, wanted: null };

  it('works out the profit of buying at one price and selling at another', () => {
    const result = calculate(items, buy);
    expect(result.units).toBe(3);
    expect(result.invested).toBe(150);
    expect(result.profit).toBe(50);
    expect(result.profitPerUnit).toBeCloseTo(16.67, 2);
    expect(result.minSale).toBe(50);
    expect(result.maxPrice).toBeNull();
  });

  it('counts the units to get the money back, cheapest first', () => {
    expect(calculate(items, buy).unitsToRecover).toBe(3);
    expect(calculate(items, { ...buy, price: 100 }).unitsToRecover).toBe(2);
    expect(calculate(items, { ...buy, price: 300 }).unitsToRecover).toBeNull();
  });

  it('uses your lowest prices for the worst case', () => {
    // 2 x 50 + 80 (no history: its own price) - 150
    expect(calculate(items, buy).worstProfit).toBe(30);
    expect(calculate([{ quantity: 1, sale: 10, low: null }], buy).worstProfit).toBeNull();
  });

  it('takes fees and packaging off every unit, in euros', () => {
    const result = calculate(items, { ...buy, fee: 3, packaging: 1 });
    expect(result.profit).toBe(38);
    expect(result.minSale).toBe(54);
  });

  it('finds the most to pay to earn what you want', () => {
    expect(calculate(items, { ...buy, wanted: 40 }).maxPrice).toBe(150);
    expect(calculate(items, { ...buy, wanted: 500 }).maxPrice).toBe(0);
  });

  it('splits the price of the lot by expected sale price', () => {
    expect(splitPrice(items, 100)).toEqual([30, 40]);
    const prices = splitPrice([{ quantity: 1, sale: 10 }, { quantity: 2, sale: 10 }], 10);
    expect(prices[0] + prices[1] * 2).toBeCloseTo(10, 6);
  });
});
