import { Venta } from '../interfaces/venta';
import { normalize } from './table';

/** What past sales say about a product: its unit prices. */
export interface History {
  /** 'name': sales of this very product; 'model': of products that start the same way. */
  source: 'name' | 'model' | 'none';
  /** Words the matched products share, e.g. "New Balance 560". */
  match: string;
  units: number;
  low: number | null;
  avg: number | null;
  high: number | null;
  /** Most frequent category of the matched products. */
  categoryId: number | null;
}

const words = (name: string) => normalize(name).split(/\s+/).filter(Boolean);

function summarize(sales: Venta[], source: History['source'], match: string): History {
  let units = 0;
  let revenue = 0;
  const categories = new Map<number, number>();
  for (const sale of sales) {
    units += sale.quantity;
    revenue += Number(sale.sale_price) * sale.quantity;
    const category = Number(sale.product.category_id);
    if (category) categories.set(category, (categories.get(category) ?? 0) + sale.quantity);
  }
  const prices = sales.map((sale) => Number(sale.sale_price));
  return {
    source,
    match,
    units,
    low: prices.length ? Math.min(...prices) : null,
    avg: units ? revenue / units : null,
    high: prices.length ? Math.max(...prices) : null,
    categoryId: [...categories].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
  };
}

/**
 * Sales of the product, matched by name. With none, sales of products that start the same
 * way, dropping words from the end: "New Balance 560 Verdes" uses "New Balance 560" (its
 * other colours), then "New Balance". Never fewer than two words, unless the name has one.
 */
export function productHistory(name: string, sales: Venta[]): History {
  const target = words(name);
  const shortest = target.length > 1 ? 2 : 1;
  for (let size = target.length; size >= shortest && size > 0; size--) {
    const prefix = target.slice(0, size);
    const matched = sales.filter((sale) => {
      const own = words(sale.product.name);
      return prefix.every((word, i) => own[i] === word);
    });
    if (matched.length) {
      const match = name.trim().split(/\s+/).slice(0, size).join(' ');
      return summarize(matched, size === target.length ? 'name' : 'model', match);
    }
  }
  return { source: 'none', match: '', units: 0, low: null, avg: null, high: null, categoryId: null };
}

export interface CalcItem {
  quantity: number;
  /** Price you plan to sell each unit at. */
  sale: number;
  /** Lowest price you have sold it at, if you have. */
  low: number | null;
}

export interface Purchase {
  /** What you pay for everything, without shipping. */
  price: number;
  shipping: number;
  /** Advanced: fee of the platform per sale, in euros. */
  fee: number;
  /** Advanced: packaging and other costs per unit. */
  packaging: number;
  /** Advanced: least you want to earn, to work out the most to pay. */
  wanted: number | null;
}

export interface CalcResult {
  units: number;
  /** Money in: purchase and shipping. */
  invested: number;
  /** Money back from the sales after fees and packaging. */
  income: number;
  profit: number;
  profitPerUnit: number;
  /** Units to sell to get back what you paid; null if selling them all is not enough. */
  unitsToRecover: number | null;
  /** Least each unit has to sell for, on average, not to lose money. */
  minSale: number;
  /** Profit selling at your lowest past prices; null without history. */
  worstProfit: number | null;
  /** Most to pay (without shipping) to earn what you want. */
  maxPrice: number | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function calculate(items: CalcItem[], buy: Purchase): CalcResult {
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  const extras = units * (buy.fee + buy.packaging);
  const income = items.reduce((sum, item) => sum + item.quantity * item.sale, 0) - extras;
  const invested = buy.price + buy.shipping;
  const profit = income - invested;

  // Units go in order of price, cheapest first, so the count is not optimistic
  let unitsToRecover: number | null = null;
  let back = 0;
  let sold = 0;
  for (const item of [...items].sort((a, b) => a.sale - b.sale)) {
    const net = item.sale - buy.fee - buy.packaging;
    for (let i = 0; i < item.quantity && unitsToRecover === null; i++) {
      back += net;
      sold++;
      if (back >= invested - 0.005) unitsToRecover = sold;
    }
  }

  const known = items.some((item) => item.low !== null);
  const worstIncome = items.reduce((sum, item) => sum + item.quantity * (item.low ?? item.sale), 0) - extras;


  return {
    units,
    invested,
    income,
    profit,
    profitPerUnit: units ? profit / units : 0,
    unitsToRecover: invested > 0 ? unitsToRecover : 0,
    minSale: units ? round2(invested / units + buy.fee + buy.packaging) : 0,
    worstProfit: known ? worstIncome - invested : null,
    maxPrice: buy.wanted !== null ? round2(Math.max(0, income - buy.shipping - buy.wanted)) : null,
  };
}

/**
 * Splits the price of the lot among its products by what each is expected to sell for, so
 * the lot can be saved with a purchase price per unit. Cents left over go to the first one.
 */
export function splitPrice(items: { quantity: number; sale: number }[], total: number): number[] {
  const expected = items.reduce((sum, item) => sum + item.quantity * item.sale, 0);
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  if (!units) return [];
  const prices = items.map((item) => round2(expected > 0 ? (total * item.sale) / expected : total / units));
  const gap = round2(total - items.reduce((sum, item, i) => sum + prices[i] * item.quantity, 0));
  if (gap && items[0].quantity === 1) prices[0] = round2(prices[0] + gap);
  return prices;
}
