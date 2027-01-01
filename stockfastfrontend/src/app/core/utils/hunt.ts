import { Stats } from './stats';
import { normalize } from './table';

/** A model to look for, from your sales or written down by hand. */
export interface Prey {
  key: string;
  name: string;
  categoryId: number | null;
  /** Average, lowest and highest price you sell it at. */
  avg: number;
  low: number;
  high: number;
  units: number;
  stock: number;
  /** Written down by hand: never sold, so the price is a guess. */
  manual: boolean;
}

export interface ManualPrey {
  name: string;
  price: number;
}

/** Models you have sold, plus the ones written down that you have not sold yet. */
export function huntList(products: Stats[], manual: ManualPrey[]): Prey[] {
  const sold = products
    .filter((stats) => stats.units > 0)
    .map((stats): Prey => {
      const prices = stats.sales.map((sale) => Number(sale.sale_price));
      return {
        key: stats.key,
        name: stats.name,
        categoryId: stats.categoryId,
        avg: stats.revenue / stats.units,
        low: Math.min(...prices),
        high: Math.max(...prices),
        units: stats.units,
        stock: stats.stockUnits,
        manual: false,
      };
    });
  const known = new Set(sold.map((prey) => normalize(prey.name)));
  const added = manual
    .filter((item) => !known.has(normalize(item.name)))
    .map((item): Prey => ({
      key: `manual:${normalize(item.name)}`,
      name: item.name,
      categoryId: null,
      avg: item.price,
      low: item.price,
      high: item.price,
      units: 0,
      stock: 0,
      manual: true,
    }));
  return [...added, ...sold];
}

export interface HuntRules {
  /** Least you want to earn per unit. */
  wanted: number;
  /** Shipping you expect to pay per unit. */
  shipping: number;
  /** Count on your lowest price instead of the average. */
  careful: boolean;
}

const salePrice = (prey: Prey, rules: HuntRules) => (rules.careful ? prey.low : prey.avg);

/** Most to pay for a unit; zero or less means it does not leave what you want. */
export const maxPay = (prey: Prey, rules: HuntRules) => salePrice(prey, rules) - rules.wanted - rules.shipping;

/** What you would earn paying what they ask. */
export const earnAt = (prey: Prey, rules: HuntRules, asked: number) => salePrice(prey, rules) - rules.shipping - asked;
