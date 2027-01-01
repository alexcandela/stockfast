import { Product } from '../interfaces/product';
import { Venta } from '../interfaces/venta';
import { productTree, Stats, StatsNode } from './stats';

/* ------------------------------------------------------------------ Lots */

export interface LotInsight {
  id: number;
  supplier: string;
  agency: string;
  date: string;
  /** Units the lot came with: what is left plus what was sold. */
  bought: number;
  sold: number;
  left: number;
  /** Purchase of every unit plus the shipping of the lot. */
  cost: number;
  shipping: number;
  /** Money in from its sales. */
  revenue: number;
  /** Profit of the units sold. */
  benefit: number;
  /** Shipping of the units sold. */
  soldShipping: number;
  /** Share of the cost already back, from 0. */
  recovered: number;
  /** Money still to get back before the lot pays for itself. */
  toRecover: number;
  /** What the stock left would bring at its estimated price. */
  leftValue: number;
}

const NO_SUPPLIER = 'Sin proveedor';
const NO_AGENCY = 'Sin agencia';

/**
 * Every lot with sales or stock. A product shows up in its sales (with the quantity left
 * now) and, while it has stock, in the stock list; both are merged by id.
 */
export function lotInsights(sales: Venta[], stock: Product[]): LotInsight[] {
  const products = new Map<number, { product: Product; sold: number }>();
  const productOf = (product: Product) => {
    const id = Number(product.id);
    let entry = products.get(id);
    if (!entry) products.set(id, (entry = { product, sold: 0 }));
    return entry;
  };
  for (const product of stock) productOf(product).product = product;

  const lots = new Map<number, LotInsight>();
  const lotOf = (product: Product): LotInsight => {
    const purchase = product.purchase;
    const id = Number(purchase?.id);
    let lot = lots.get(id);
    if (!lot) {
      const shipping = Number(purchase?.shipping_cost ?? 0);
      lot = {
        id,
        supplier: purchase?.supplier_name?.trim() || NO_SUPPLIER,
        agency: purchase?.shipping_agency?.trim() || NO_AGENCY,
        date: `${purchase?.purchase_date ?? ''}`.slice(0, 10),
        bought: 0,
        sold: 0,
        left: 0,
        cost: shipping,
        shipping,
        revenue: 0,
        benefit: 0,
        soldShipping: 0,
        recovered: 0,
        toRecover: 0,
        leftValue: 0,
      };
      lots.set(id, lot);
    }
    return lot;
  };

  for (const sale of sales) {
    productOf(sale.product).sold += sale.quantity;
    const lot = lotOf(sale.product);
    lot.revenue += Number(sale.sale_price) * sale.quantity;
    lot.benefit += Number(sale.benefit);
    lot.soldShipping += Number(sale.total_shipping_cost);
  }

  for (const { product, sold } of products.values()) {
    const lot = lotOf(product);
    const left = Number(product.quantity);
    lot.bought += left + sold;
    lot.sold += sold;
    lot.left += left;
    lot.cost += Number(product.purchase_price) * (left + sold);
    lot.leftValue += Number(product.estimated_sale_price) * left;
  }

  for (const lot of lots.values()) {
    lot.recovered = lot.cost > 0 ? lot.revenue / lot.cost : 1;
    lot.toRecover = Math.max(0, lot.cost - lot.revenue);
  }
  return [...lots.values()];
}

export interface GroupInsight {
  name: string;
  lots: number;
  bought: number;
  sold: number;
  benefit: number;
  shipping: number;
  /** Lots that have paid for themselves. */
  paid: number;
}

function groupLots(lots: LotInsight[], key: (lot: LotInsight) => string): GroupInsight[] {
  const groups = new Map<string, GroupInsight>();
  for (const lot of lots) {
    const name = key(lot);
    const group = groups.get(name) ?? { name, lots: 0, bought: 0, sold: 0, benefit: 0, shipping: 0, paid: 0 };
    group.lots++;
    group.bought += lot.bought;
    group.sold += lot.sold;
    group.benefit += lot.benefit;
    group.shipping += lot.shipping;
    if (lot.recovered >= 1) group.paid++;
    groups.set(name, group);
  }
  return [...groups.values()];
}

/** Suppliers, best first. */
export const supplierInsights = (lots: LotInsight[]) =>
  groupLots(lots, (lot) => lot.supplier).sort((a, b) => b.benefit - a.benefit);

/** Shipping agencies, cheapest per unit first. */
export const agencyInsights = (lots: LotInsight[]) =>
  groupLots(lots, (lot) => lot.agency).sort((a, b) => a.shipping / (a.bought || 1) - b.shipping / (b.bought || 1));

export interface SizeInsight {
  label: string;
  lots: number;
  bought: number;
  sold: number;
  benefit: number;
}

const SIZES = [
  { label: '1 a 3 unidades', max: 3 },
  { label: '4 a 9 unidades', max: 9 },
  { label: '10 o más', max: Infinity },
];

/** Small, medium and big lots, with the ones there are. */
export function sizeInsights(lots: LotInsight[]): SizeInsight[] {
  const sizes = SIZES.map(({ label }) => ({ label, lots: 0, bought: 0, sold: 0, benefit: 0 }));
  for (const lot of lots) {
    const size = sizes[SIZES.findIndex(({ max }) => lot.bought <= max)];
    size.lots++;
    size.bought += lot.bought;
    size.sold += lot.sold;
    size.benefit += lot.benefit;
  }
  return sizes.filter((size) => size.lots > 0);
}

/* -------------------------------------------------------------- Products */

export type Quadrant = 'star' | 'trap' | 'gem' | 'dud';

export interface MapPoint {
  key: string;
  name: string;
  categoryId: number | null;
  units: number;
  perUnit: number;
  benefit: number;
  stockUnits: number;
  quadrant: Quadrant;
}

export interface ProductMap {
  points: MapPoint[];
  /** Lines that split the map: the median of each axis. */
  units: number;
  perUnit: number;
  /** Products left out for selling too little. */
  hidden: number;
  minUnits: number;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

/** Models, not colours: "New Balance 560" with all its colours is one point. */
export function models(groups: Stats[]): Stats[] {
  const flat: Stats[] = [];
  const walk = (nodes: StatsNode[]) =>
    nodes.forEach((node) => {
      if (node.stats.key.startsWith('brand:')) walk(node.children);
      else flat.push(node.stats);
    });
  walk(productTree(groups));
  return flat;
}

/**
 * Each model by units sold and profit per unit, split by the medians of the user's own
 * products, so the map works for cheap and dear products alike.
 */
export function productMap(groups: Stats[]): ProductMap {
  const all = models(groups).filter((stats) => stats.units > 0);
  // Products sold once say little; with few products, keep them all
  const minUnits = all.filter((stats) => stats.units >= 2).length >= 4 ? 2 : 1;
  const shown = all.filter((stats) => stats.units >= minUnits);
  const units = shown.length ? median(shown.map((stats) => stats.units)) : 0;
  const perUnit = shown.length ? median(shown.map((stats) => stats.benefit / stats.units)) : 0;

  const points = shown.map((stats): MapPoint => {
    const per = stats.benefit / stats.units;
    const many = stats.units >= units;
    const much = per >= perUnit;
    return {
      key: stats.key,
      name: stats.name,
      categoryId: stats.categoryId,
      units: stats.units,
      perUnit: per,
      benefit: stats.benefit,
      stockUnits: stats.stockUnits,
      quadrant: much ? (many ? 'star' : 'gem') : many ? 'trap' : 'dud',
    };
  });
  return { points, units, perUnit, hidden: all.length - shown.length, minUnits };
}

export interface Dependence {
  /** Share of the profit from the three best products, from 0. */
  top3: number;
  top3Names: string[];
  supplier: string | null;
  /** Share of the profit from the best supplier, from 0. */
  supplierShare: number;
}

export function dependence(groups: Stats[], suppliers: GroupInsight[]): Dependence {
  const winners = models(groups)
    .filter((stats) => stats.benefit > 0)
    .sort((a, b) => b.benefit - a.benefit);
  const total = winners.reduce((sum, stats) => sum + stats.benefit, 0);
  const top = winners.slice(0, 3);
  const supplierTotal = suppliers.reduce((sum, group) => sum + Math.max(0, group.benefit), 0);
  const best = suppliers.find((group) => group.benefit > 0) ?? null;
  return {
    top3: total ? top.reduce((sum, stats) => sum + stats.benefit, 0) / total : 0,
    top3Names: top.map((stats) => stats.name),
    supplier: best && suppliers.length > 1 ? best.name : null,
    supplierShare: best && supplierTotal ? best.benefit / supplierTotal : 0,
  };
}

/* -------------------------------------------------------- Prices and dates */

export interface PriceTier {
  label: string;
  min: number;
  max: number;
  units: number;
  revenue: number;
  benefit: number;
}

/** Rounds a limit to a price people use: to 1 € under 20, to 5 € under 100, then to 10 €. */
const nice = (n: number) => (n < 20 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10);

/**
 * Up to four price ranges cut by the user's own unit prices (quartiles), so each one has
 * sales whether they sell at 10 € or at 200 €. `value` cuts by something else, e.g. cost.
 */
export function priceTiers(
  sales: Venta[],
  value: (sale: Venta) => number = (sale) => Number(sale.sale_price),
): PriceTier[] {
  if (!sales.length) return [];
  const units = sales.flatMap((sale) => Array(sale.quantity).fill(value(sale)) as number[]);
  units.sort((a, b) => a - b);
  const at = (q: number) => units[Math.min(units.length - 1, Math.floor(units.length * q))];
  const cuts = [...new Set([0.25, 0.5, 0.75].map((q) => nice(at(q))))].filter((cut) => cut > units[0]);

  const limits = [-Infinity, ...cuts, Infinity];
  const tiers: PriceTier[] = limits.slice(0, -1).map((min, i) => {
    const max = limits[i + 1];
    const label =
      min === -Infinity ? (max === Infinity ? 'Todos' : `Menos de ${max} €`) : max === Infinity ? `${min} € o más` : `${min} a ${max} €`;
    return { label, min, max, units: 0, revenue: 0, benefit: 0 };
  });
  for (const sale of sales) {
    const at = value(sale);
    const tier = tiers.find((t) => at >= t.min && at < t.max)!;
    tier.units += sale.quantity;
    tier.revenue += Number(sale.sale_price) * sale.quantity;
    tier.benefit += Number(sale.benefit);
  }
  return tiers.filter((tier) => tier.units > 0);
}

export interface Slot {
  label: string;
  units: number;
  benefit: number;
}

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function slots(sales: Venta[], labels: string[], index: (date: Date) => number): Slot[] {
  const result = labels.map((label) => ({ label, units: 0, benefit: 0 }));
  for (const sale of sales) {
    const [y, m, d] = `${sale.sale_date}`.slice(0, 10).split('-').map(Number);
    const slot = result[index(new Date(y, m - 1, d))];
    slot.units += sale.quantity;
    slot.benefit += Number(sale.benefit);
  }
  return result;
}

/** Sales by day of the week, Monday first. */
export const weekdays = (sales: Venta[]) => slots(sales, WEEKDAYS, (date) => (date.getDay() + 6) % 7);

/** Sales by month of the year. */
export const months = (sales: Venta[]) => slots(sales, MONTHS, (date) => date.getMonth());

/** Days between the first and the last sale. */
export function historyDays(sales: Venta[]): number {
  const dates = sales.map((sale) => Date.parse(`${sale.sale_date}`.slice(0, 10))).filter(Number.isFinite);
  return dates.length ? (Math.max(...dates) - Math.min(...dates)) / 86_400_000 : 0;
}

/** The slot with the most of something, or null when nothing sold. */
export const best = <T>(items: T[], value: (item: T) => number): T | null =>
  items.reduce<T | null>((top, item) => (value(item) > 0 && (!top || value(item) > value(top)) ? item : top), null);
