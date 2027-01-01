import { Venta } from '../interfaces/venta';
import { PriceTier, priceTiers } from './insights';
import { Stats } from './stats';

/* -------------------------------------------------------------- What if */

/** What changes in each unit already sold, in euros, and how many are sold, in %. */
export interface Change {
  price: number;
  cost: number;
  shipping: number;
  volume: number;
}

export const NO_CHANGE: Change = { price: 0, cost: 0, shipping: 0, volume: 0 };

export interface WhatIfRow {
  key: string;
  name: string;
  units: number;
  before: number;
  after: number;
  removed: boolean;
}

export interface WhatIf {
  rows: WhatIfRow[];
  before: number;
  after: number;
  /** Profit per unit sold; null when nothing is sold. */
  perUnitBefore: number | null;
  perUnitAfter: number | null;
  /**
   * Sales of the changed products you could lose and still earn the same. Negative: sales
   * you would need on top. Null when no number of sales gets there, or nothing changes.
   */
  spare: number | null;
  /** Units sold of the changed products. */
  scopeUnits: number;
  /** Money that went into the products you drop. */
  freed: number;
  /** What that money would earn in the products you keep, at the return they give. */
  reinvested: number;
}

/** Past sales again, with something changed in one product (`scope`) or in all of them (null). */
export function whatIf(products: Stats[], change: Change, scope: string | null, removed: ReadonlySet<string>): WhatIf {
  const volume = Math.max(0, 1 + change.volume / 100);
  const result: WhatIf = {
    rows: [],
    before: 0,
    after: 0,
    perUnitBefore: null,
    perUnitAfter: null,
    spare: null,
    scopeUnits: 0,
    freed: 0,
    reinvested: 0,
  };
  let units = 0;
  let unitsAfter = 0;
  let keptCost = 0;
  let scopeBefore = 0;
  let scopeAfter = 0;

  for (const { key, name, sales, units: sold } of products) {
    const changed = scope === null || scope === key;
    const isRemoved = removed.has(key);
    let before = 0;
    let after = 0;
    let costBefore = 0;
    let costAfter = 0;
    for (const sale of sales) {
      const n = sale.quantity;
      const buy = Number(sale.total_purchase_price);
      const ship = Number(sale.total_shipping_cost);
      before += Number(sale.benefit);
      costBefore += buy + ship;
      // Nothing can cost, or sell for, less than zero
      const cost = changed ? Math.max(0, buy + change.cost * n) + Math.max(0, ship + change.shipping * n) : buy + ship;
      const income = Math.max(0, Number(sale.sale_price) + (changed ? change.price : 0)) * n;
      costAfter += cost;
      after += income - cost;
    }
    if (changed && !isRemoved) {
      result.scopeUnits += sold;
      scopeBefore += before;
      scopeAfter += after;
    }
    const factor = isRemoved ? 0 : changed ? volume : 1;
    result.rows.push({ key, name, units: sold, before, after: after * factor, removed: isRemoved });
    result.before += before;
    result.after += after * factor;
    units += sold;
    unitsAfter += sold * factor;
    keptCost += costAfter * factor;
    if (isRemoved) result.freed += costBefore;
  }

  result.perUnitBefore = units ? result.before / units : null;
  result.perUnitAfter = unitsAfter ? result.after / unitsAfter : null;
  if ((change.price || change.cost || change.shipping) && scopeBefore > 0 && scopeAfter > 0) {
    const needed = Math.ceil((scopeBefore * result.scopeUnits) / scopeAfter - 1e-6);
    result.spare = result.scopeUnits - needed;
  }
  if (keptCost > 0) result.reinvested = result.freed * (result.after / keptCost);
  return result;
}

/* ----------------------------------------------------- Few dear, many cheap */

export const unitCost = (sale: Venta) =>
  sale.quantity ? (Number(sale.total_purchase_price) + Number(sale.total_shipping_cost)) / sale.quantity : 0;

/** Ranges by what each unit cost you, shipping included. */
export const costTiers = (sales: Venta[]): PriceTier[] => priceTiers(sales, unitCost);

export interface BudgetOption {
  label: string;
  /** Sales behind the averages. */
  history: number;
  cost: number;
  price: number;
  /** Units the budget pays for. */
  units: number;
  sold: number;
  invested: number;
  spare: number;
  profit: number;
  /** Sales to get the money back; null if selling them all is not enough. */
  toRecover: number | null;
}

/** The same money in each range: what you could buy and earn, leaving some unsold (%). */
export function budgetOptions(tiers: PriceTier[], budget: number, unsold: number): BudgetOption[] {
  return tiers.map((tier) => {
    const price = tier.revenue / tier.units;
    const cost = (tier.revenue - tier.benefit) / tier.units;
    const units = cost > 0 ? Math.floor(budget / cost + 1e-9) : 0;
    const sold = units - Math.round((units * unsold) / 100);
    const invested = units * cost;
    const needed = price > 0 ? Math.ceil(invested / price - 1e-9) : Infinity;
    return {
      label: tier.label,
      history: tier.units,
      cost,
      price,
      units,
      sold,
      invested,
      spare: budget - invested,
      profit: sold * price - invested,
      toRecover: needed <= units ? needed : null,
    };
  });
}

/* ------------------------------------------------------------- Snowball */

export interface SnowballInput {
  /** Money you start with. */
  start: number;
  /** Profit for each euro of cost, e.g. 0.6. */
  rate: number;
  /** Share of the stock you sell each month, 0 to 1. */
  turnover: number;
  /** Share of the profit that goes back into stock, 0 to 1. */
  reinvest: number;
  /** Most units you can sell in a month. */
  maxUnits: number;
  /** What a unit costs you, shipping included. */
  unitCost: number;
  months: number;
}

export interface SnowballPoint {
  month: number;
  /** Money in stock or ready to buy it. */
  working: number;
  /** Profit taken out so far. */
  pocket: number;
  profit: number;
  units: number;
  /** You had money for more sales than you can make. */
  capped: boolean;
}

/** Month by month, selling part of the stock and putting part of the profit back. */
export function snowball(input: SnowballInput): SnowballPoint[] {
  const points: SnowballPoint[] = [{ month: 0, working: input.start, pocket: 0, profit: 0, units: 0, capped: false }];
  let working = input.start;
  let pocket = 0;
  for (let month = 1; month <= input.months; month++) {
    const wanted = working * input.turnover;
    const limit = input.maxUnits * input.unitCost;
    const cost = Math.min(wanted, limit);
    const profit = cost * input.rate;
    // A loss always comes out of the stock money
    const back = profit > 0 ? profit * input.reinvest : profit;
    working += back;
    pocket += profit - back;
    points.push({
      month,
      working,
      pocket,
      profit,
      units: input.unitCost > 0 ? cost / input.unitCost : 0,
      capped: wanted > limit + 1e-9,
    });
  }
  return points;
}

export interface Habits {
  /** Profit for each euro of cost. */
  rate: number;
  unitCost: number;
  /** Units of the month you sold the most. */
  bestMonthUnits: number;
}

/** What past sales say, to start the snowball from. Null without sales. */
export function habits(sales: Venta[]): Habits | null {
  const months = new Map<string, number>();
  let units = 0;
  let cost = 0;
  let benefit = 0;
  for (const sale of sales) {
    units += sale.quantity;
    cost += unitCost(sale) * sale.quantity;
    benefit += Number(sale.benefit);
    const month = `${sale.sale_date}`.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + sale.quantity);
  }
  if (!units || cost <= 0) return null;
  return { rate: benefit / cost, unitCost: cost / units, bestMonthUnits: Math.max(...months.values()) };
}
