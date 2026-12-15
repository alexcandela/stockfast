import { Product } from '../interfaces/product';
import { Venta } from '../interfaces/venta';
import { normalize } from './table';

/** Everything earned, spent and left for one product, one lot or all of them. */
export interface Stats {
  key: string;
  name: string;
  detail: string;
  categoryId: number | null;
  units: number;
  revenue: number;
  purchaseCost: number;
  shippingCost: number;
  benefit: number;
  stockUnits: number;
  /** Purchase price plus shipping of the units still in stock. */
  stockValue: number;
  /** Profit of the stock if it sells at its estimated price. */
  stockBenefit: number;
  sales: Venta[];
}

export type GroupBy = 'product' | 'lot';

const emptyStats = (key: string, name: string): Stats => ({
  key,
  name,
  detail: '',
  categoryId: null,
  units: 0,
  revenue: 0,
  purchaseCost: 0,
  shippingCost: 0,
  benefit: 0,
  stockUnits: 0,
  stockValue: 0,
  stockBenefit: 0,
  sales: [],
});

function addSale(stats: Stats, sale: Venta) {
  stats.units += sale.quantity;
  stats.revenue += sale.sale_price * sale.quantity;
  stats.purchaseCost += sale.total_purchase_price;
  stats.shippingCost += sale.total_shipping_cost;
  stats.benefit += sale.benefit;
  stats.sales.push(sale);
}

function addStock(stats: Stats, product: Product) {
  const cost = Number(product.purchase_price) + Number(product.shipping_cost_per_unit);
  stats.stockUnits += product.quantity;
  stats.stockValue += cost * product.quantity;
  stats.stockBenefit += (Number(product.estimated_sale_price) - cost) * product.quantity;
}

/**
 * Groups sales and current stock. Products are matched by name, so the same
 * product bought in several lots or sizes counts as one.
 */
export function groupStats(sales: Venta[], stock: Product[], by: GroupBy): Stats[] {
  const groups = new Map<string, Stats>();

  const groupOf = (product: Product): Stats => {
    const lot = product.purchase?.id;
    const key = by === 'lot' ? `${lot}` : normalize(product.name);
    let group = groups.get(key);
    if (!group) {
      group = emptyStats(key, by === 'lot' ? `Lote #${lot}` : product.name);
      if (by === 'lot') {
        const date = `${product.purchase?.purchase_date ?? ''}`.slice(0, 10).split('-').reverse().join('/');
        group.detail = [product.purchase?.supplier_name, date].filter(Boolean).join(' · ');
      } else {
        group.categoryId = Number(product.category_id);
        group.detail = product.category?.name ?? '';
      }
      groups.set(key, group);
    }
    return group;
  };

  for (const sale of sales) addSale(groupOf(sale.product), sale);
  for (const product of stock) addStock(groupOf(product), product);
  return [...groups.values()];
}

export function totalStats(sales: Venta[], stock: Product[], name: string): Stats {
  const total = emptyStats('', name);
  for (const sale of sales) addSale(total, sale);
  for (const product of stock) addStock(total, product);
  return total;
}

/** Profit over the cost of what was sold (same formula as the Sales page). */
export function roi({ benefit, purchaseCost, shippingCost }: Stats): number | null {
  const cost = purchaseCost + shippingCost;
  return cost > 0 ? (benefit / cost) * 100 : null;
}

/** Profit over revenue. */
export function margin({ benefit, revenue }: Stats): number | null {
  return revenue > 0 ? (benefit / revenue) * 100 : null;
}

/** Month with the highest profit, as "YYYY-MM". */
export function bestMonth({ sales }: Stats): { month: string; benefit: number } | null {
  const months = new Map<string, number>();
  for (const { sale_date, benefit } of sales) {
    const month = `${sale_date}`.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + benefit);
  }
  const [best] = [...months].sort((a, b) => b[1] - a[1]);
  return best ? { month: best[0], benefit: best[1] } : null;
}
