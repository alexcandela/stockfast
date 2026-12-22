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

/** Several groups as one, e.g. every variant of a brand found by a search. */
export function mergeStats(groups: Stats[], name: string): Stats {
  const merged = emptyStats('', name);
  for (const group of groups) {
    merged.units += group.units;
    merged.revenue += group.revenue;
    merged.purchaseCost += group.purchaseCost;
    merged.shippingCost += group.shippingCost;
    merged.benefit += group.benefit;
    merged.stockUnits += group.stockUnits;
    merged.stockValue += group.stockValue;
    merged.stockBenefit += group.stockBenefit;
    merged.sales.push(...group.sales);
  }
  return merged;
}

/** A product, the colours of one product, or the models of a brand. */
export interface StatsNode {
  stats: Stats;
  /** Name without the words of its group ("Negras" inside "New Balance 560"). */
  label: string;
  children: StatsNode[];
}

const words = (name: string) => name.trim().split(/\s+/);

/**
 * Puts the colours of the same product together: names equal but for the last word, as
 * "New Balance 560 Blancas" and "New Balance 560 Negras", go inside "New Balance 560".
 * A product called just "New Balance 560" goes in too. A group needs two products or more.
 */
export function productTree(products: Stats[]): StatsNode[] {
  const full = (p: Stats) => words(p.name).map(normalize).join(' ');
  const base = (p: Stats) => words(p.name).slice(0, -1).map(normalize).join(' ');

  const count = new Map<string, number>();
  const bump = (key: string) => count.set(key, (count.get(key) ?? 0) + 1);
  products.forEach((p) => base(p) && bump(base(p)));
  products.forEach((p) => count.has(full(p)) && bump(full(p)));

  const groupOf = (p: Stats): string | null => {
    if (base(p) && count.get(base(p))! >= 2) return base(p);
    if ((count.get(full(p)) ?? 0) >= 2) return full(p);
    return null;
  };

  const nodes: StatsNode[] = [];
  const groups = new Map<string, StatsNode>();
  for (const product of products) {
    const key = groupOf(product);
    if (!key) {
      nodes.push({ stats: product, label: product.name, children: [] });
      continue;
    }
    const size = key.split(' ').length;
    let group = groups.get(key);
    if (!group) {
      const name = words(product.name).slice(0, size).join(' ');
      group = { stats: emptyStats(`group:${key}`, name), label: name, children: [] };
      groups.set(key, group);
      nodes.push(group);
    }
    group.children.push({
      stats: product,
      label: words(product.name).slice(size).join(' ') || product.name,
      children: [],
    });
  }

  for (const group of groups.values()) sumUp(group, `${group.children.length} variantes`);
  return brandTree(nodes, groups);
}

/** Fills a group with the totals of its children. */
function sumUp(group: StatsNode, detail: string) {
  const children = group.children.map((child) => child.stats);
  group.stats = { ...mergeStats(children, group.stats.name), key: group.stats.key };
  group.stats.detail = detail;
  const categories = new Set(children.map((p) => p.categoryId));
  group.stats.categoryId = categories.size === 1 ? children[0].categoryId : null;
}

/**
 * Puts the models of a brand together: "New Balance 560" and "New Balance 9060" go inside
 * "New Balance", with any other "New Balance ..." product. A brand needs two models with
 * colours or more, so "Camiseta Supreme" and "Camiseta Burberry" stay apart.
 */
function brandTree(nodes: StatsNode[], groups: Map<string, StatsNode>): StatsNode[] {
  const brandOf = (key: string) => key.split(' ').slice(0, -1).join(' ');
  const models = new Map<string, number>();
  for (const key of groups.keys()) {
    const brand = brandOf(key);
    if (brand) models.set(brand, (models.get(brand) ?? 0) + 1);
  }
  const brands = [...models].filter(([, n]) => n >= 2).map(([brand]) => brand);
  if (!brands.length) return nodes;

  const keyOf = new Map([...groups].map(([key, group]) => [group, key]));
  const brandFor = (node: StatsNode): string | undefined => {
    const name = keyOf.get(node) ?? words(node.stats.name).map(normalize).join(' ');
    return brands
      .filter((brand) => name.startsWith(`${brand} `))
      .sort((a, b) => b.length - a.length)[0];
  };

  const result: StatsNode[] = [];
  const brandNodes = new Map<string, StatsNode>();
  for (const node of nodes) {
    const brand = brandFor(node);
    if (!brand) {
      result.push(node);
      continue;
    }
    const size = brand.split(' ').length;
    let parent = brandNodes.get(brand);
    if (!parent) {
      const name = words(node.stats.name).slice(0, size).join(' ');
      parent = { stats: emptyStats(`brand:${brand}`, name), label: name, children: [] };
      brandNodes.set(brand, parent);
      result.push(parent);
    }
    parent.children.push({ ...node, label: words(node.stats.name).slice(size).join(' ') });
  }
  for (const parent of brandNodes.values()) sumUp(parent, `${parent.children.length} modelos`);
  return result;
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
