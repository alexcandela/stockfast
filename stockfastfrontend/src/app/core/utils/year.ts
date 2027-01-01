import { CATEGORIES } from '../constants/categories';
import { Venta } from '../interfaces/venta';
import { best, models, months, Slot } from './insights';
import { groupStats } from './stats';

export interface YearProduct {
  name: string;
  categoryId: number | null;
  units: number;
  benefit: number;
}

/** How somebody sells, from what their sales have in common. */
export interface SellerStyle {
  name: string;
  /** The figure it comes from. */
  reason: string;
}

export interface YearSummary {
  year: number;
  units: number;
  revenue: number;
  benefit: number;
  /** Profit of the year before; null without sales. */
  previous: number | null;
  months: Slot[];
  bestMonth: Slot | null;
  /** Up to three models, the most profit first. */
  podium: YearProduct[];
  style: SellerStyle | null;
  /** Unit that left the most profit. */
  bestSale: { name: string; date: string; price: number; benefit: number } | null;
  /** Day with the most units sold. */
  bestDay: { date: string; units: number } | null;
  category: { name: string; units: number } | null;
  supplier: { name: string; benefit: number } | null;
  /** Different models sold. */
  models: number;
}

const categoryOf = (sale: Venta) => CATEGORIES.find(({ id }) => id === Number(sale.product.category_id))?.name;
const yearOf = (sale: Venta) => Number(`${sale.sale_date}`.slice(0, 4));

/** Years with sales, latest first. */
export const salesYears = (sales: Venta[]) => [...new Set(sales.map(yearOf))].sort((a, b) => b - a);

/** The last finished year with sales; with none, the latest there is. */
export const defaultYear = (years: number[], current: number) => years.find((year) => year < current) ?? years[0] ?? null;

function top(sales: Venta[], key: (sale: Venta) => string | undefined, value: (sale: Venta) => number) {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    const name = key(sale);
    if (name) totals.set(name, (totals.get(name) ?? 0) + value(sale));
  }
  return best([...totals], ([, total]) => total);
}

/**
 * First that fits: most sales in one category, most in one month, sales nearly every
 * month, or a bit of everything.
 */
export function sellerStyle(sales: Venta[], slots: Slot[]): SellerStyle | null {
  const units = sales.reduce((total, sale) => total + sale.quantity, 0);
  if (!units) return null;
  const category = top(sales, categoryOf, (sale) => sale.quantity);
  const categories = new Set(sales.map(categoryOf).filter(Boolean)).size;
  const active = slots.filter((slot) => slot.units > 0).length;
  const peak = best(slots, (slot) => slot.units)!;
  const share = (part: number) => Math.round((part / units) * 100);

  if (category && share(category[1]) >= 60) {
    return { name: 'Especialista', reason: `El ${share(category[1])} % de las ventas, en ${category[0].toLowerCase()}` };
  }
  if (active >= 3 && share(peak.units) >= 35) {
    return { name: 'A rachas', reason: `El ${share(peak.units)} % de las ventas, en un solo mes` };
  }
  if (active >= 10) return { name: 'Constante', reason: active === 12 ? 'Ventas todos los meses del año' : `Ventas en ${active} de los 12 meses` };
  if (categories >= 4) return { name: 'Todoterreno', reason: `Ventas de ${categories} categorías distintas` };
  return { name: 'Paso a paso', reason: `${units} ${units === 1 ? 'venta' : 'ventas'} en ${active} ${active === 1 ? 'mes' : 'meses'}` };
}

export function yearSummary(all: Venta[], year: number): YearSummary {
  const sales = all.filter((sale) => yearOf(sale) === year);
  const before = all.filter((sale) => yearOf(sale) === year - 1);
  const sum = (items: Venta[], value: (sale: Venta) => number) => items.reduce((total, sale) => total + value(sale), 0);
  const perUnit = (sale: Venta) => (sale.quantity ? Number(sale.benefit) / sale.quantity : 0);

  const sold = models(groupStats(sales, [], 'product'));
  const slots = months(sales);
  const podium = sold
    .filter((stats) => stats.benefit > 0)
    .sort((a, b) => b.benefit - a.benefit)
    .slice(0, 3)
    .map(({ name, categoryId, units, benefit }) => ({ name, categoryId, units, benefit }));
  const sale = best(sales, perUnit);
  const day = top(sales, (s) => `${s.sale_date}`.slice(0, 10), (s) => s.quantity);
  const category = top(sales, categoryOf, (s) => s.quantity);
  const supplier = top(sales, (s) => s.product.purchase?.supplier_name?.trim(), (s) => Number(s.benefit));

  return {
    year,
    units: sum(sales, (s) => s.quantity),
    revenue: sum(sales, (s) => Number(s.sale_price) * s.quantity),
    benefit: sum(sales, (s) => Number(s.benefit)),
    previous: before.length ? sum(before, (s) => Number(s.benefit)) : null,
    months: slots,
    bestMonth: best(slots, (slot) => slot.benefit),
    podium,
    style: sellerStyle(sales, slots),
    bestSale: sale && {
      name: sale.product.name,
      date: `${sale.sale_date}`.slice(0, 10),
      price: Number(sale.sale_price),
      benefit: perUnit(sale),
    },
    bestDay: day && { date: day[0], units: day[1] },
    category: category && { name: category[0], units: category[1] },
    supplier: supplier && { name: supplier[0], benefit: supplier[1] },
    models: sold.length,
  };
}
