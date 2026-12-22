import { Product } from '../interfaces/product';
import { Venta } from '../interfaces/venta';
import { bestMonth, groupStats, margin, mergeStats, productTree, roi, StatsNode, totalStats } from './stats';

const product = (name: string, lot: number, quantity = 0) =>
  // The API sends decimals as text
  ({
    name,
    quantity,
    purchase_price: '10.00',
    shipping_cost_per_unit: '2.00',
    estimated_sale_price: '25.00',
    category_id: 2,
    category: { id: 2, name: 'Ropa' },
    purchase: { id: lot, supplier_name: 'Proveedor', purchase_date: '2026-03-05' },
  }) as unknown as Product;

const sale = (item: Product, date: string, quantity: number, price: number) =>
  ({
    product: item,
    sale_date: date,
    quantity,
    sale_price: price,
    total_purchase_price: 10 * quantity,
    total_shipping_cost: 2 * quantity,
    benefit: (price - 12) * quantity,
  }) as unknown as Venta;

describe('stats', () => {
  const sales = [
    sale(product('Camiseta', 1), '2026-01-10', 2, 30),
    sale(product('camiseta ', 2), '2026-02-10', 1, 20),
    sale(product('Anillo', 2), '2026-02-11', 1, 6),
  ];
  const stock = [product('Camiseta', 2, 3), product('Gorra', 3, 1)];
  const find = (by: 'product' | 'lot', name: string) => groupStats(sales, stock, by).find((g) => g.name === name)!;

  it('adds the same product of every lot', () => {
    const shirt = find('product', 'Camiseta');
    expect(shirt.units).toBe(3);
    expect(shirt.revenue).toBe(80);
    expect(shirt.purchaseCost + shirt.shippingCost).toBe(36);
    expect(shirt.benefit).toBe(44);
    expect(roi(shirt)).toBeCloseTo(122.22, 2);
    expect(margin(shirt)).toBeCloseTo(55, 6);
    expect(shirt.stockUnits).toBe(3);
    expect(shirt.stockValue).toBe(36);
    expect(shirt.stockBenefit).toBe(39);
  });

  it('groups by lot and keeps losses', () => {
    const lot = find('lot', 'Lote #2');
    expect(lot.detail).toBe('Proveedor · 05/03/2026');
    expect(lot.benefit).toBe(2);
    expect(find('product', 'Anillo').benefit).toBe(-6);
  });

  it('includes products without sales, with no percentages', () => {
    const cap = find('product', 'Gorra');
    expect(cap.units).toBe(0);
    expect(roi(cap)).toBeNull();
    expect(margin(cap)).toBeNull();
    expect(bestMonth(cap)).toBeNull();
  });

  it('the groups add up to the total', () => {
    const total = totalStats(sales, stock, 'Todo');
    const sum = groupStats(sales, stock, 'product').reduce((n, g) => n + g.benefit, 0);
    expect(total.benefit).toBe(sum);
    expect(total.benefit).toBe(38);
    expect(bestMonth(total)).toEqual({ month: '2026-01', benefit: 36 });
  });

  it('adds several groups together, as a brand with its variants', () => {
    const groups = groupStats(sales, stock, 'product').filter((g) => g.name !== 'Anillo');
    const merged = mergeStats(groups, 'Camiseta y Gorra');
    expect(merged.key).toBe('');
    expect(merged.name).toBe('Camiseta y Gorra');
    expect(merged.units).toBe(3);
    expect(merged.revenue).toBe(80);
    expect(merged.benefit).toBe(44);
    expect(merged.stockUnits).toBe(4);
    expect(merged.stockValue).toBe(48);
    expect(merged.stockBenefit).toBe(52);
    expect(merged.sales.length).toBe(2);
  });

  describe('productTree', () => {
    const names = ['New Balance 560 Blancas', 'new balance 560 Negras', 'New Balance 550 Blancas', 'Crocs Rosas', 'Crocs Negras', 'Anillo'];
    const products = names.map((name) => product(name, 1, 1));
    const tree = () => productTree(groupStats([sale(products[0], '2026-01-10', 2, 30), sale(products[1], '2026-01-11', 1, 20)], products, 'product'));
    const labels = (nodes: StatsNode[]): unknown[] =>
      nodes.map((n) => (n.children.length ? { [n.label]: labels(n.children) } : n.label));

    it('groups the colours of the same product, one level only', () => {
      expect(labels(tree())).toEqual([
        { 'New Balance 560': ['Blancas', 'Negras'] },
        'New Balance 550 Blancas',
        { Crocs: ['Rosas', 'Negras'] },
        'Anillo',
      ]);
    });

    it('does not group different products of the same brand or type', () => {
      const names = ['Nike Dunk Low Panda', 'Nike Air Max 90', 'Camiseta Supreme Box Logo', 'Camiseta Burberry Check'];
      const flat = productTree(groupStats([], names.map((name) => product(name, 1, 1)), 'product'));
      expect(labels(flat)).toEqual(names);
    });

    it('a group adds up its variants', () => {
      const nb = tree()[0];
      expect(nb.stats.name).toBe('New Balance 560');
      expect(nb.stats.key).toBe('group:new balance 560');
      expect(nb.stats.detail).toBe('2 variantes');
      expect(nb.stats.units).toBe(3);
      expect(nb.stats.benefit).toBe(44);
      expect(nb.stats.stockUnits).toBe(2);
      expect(nb.children[1].stats.name).toBe('new balance 560 Negras');
    });

    it('puts two models with colours of a brand inside the brand', () => {
      const names = ['New Balance 560 Blancas', 'New Balance 560 Negras', 'Anillo', 'New Balance 9060 Blancas', 'New Balance 9060 Negras', 'New Balance 550 Blancas'];
      const list = names.map((name) => product(name, 1, 1));
      const nested = productTree(groupStats([sale(list[0], '2026-01-10', 2, 30), sale(list[3], '2026-01-11', 1, 20)], list, 'product'));
      expect(labels(nested)).toEqual([
        { 'New Balance': [{ 560: ['Blancas', 'Negras'] }, { 9060: ['Blancas', 'Negras'] }, '550 Blancas'] },
        'Anillo',
      ]);
      const nb = nested[0];
      expect(nb.stats.key).toBe('brand:new balance');
      expect(nb.stats.detail).toBe('3 modelos');
      expect(nb.stats.units).toBe(3);
      expect(nb.stats.benefit).toBe(44);
      expect(nb.stats.stockUnits).toBe(5);
      expect(nb.children[0].stats.name).toBe('New Balance 560');
    });

    it('a product named like its group stays inside it with its full name', () => {
      const crocs = productTree(groupStats([], [product('Crocs', 1, 1), product('Crocs Negras', 1, 1)], 'product'));
      expect(labels(crocs)).toEqual([{ Crocs: ['Crocs', 'Negras'] }]);
    });
  });

  it('merging every group gives the total', () => {
    const total = totalStats(sales, stock, 'Todo');
    const merged = mergeStats(groupStats(sales, stock, 'lot'), 'Todo');
    expect({ ...merged, sales: [] }).toEqual({ ...total, sales: [] });
    expect(merged.sales.length).toBe(total.sales.length);
  });
});
