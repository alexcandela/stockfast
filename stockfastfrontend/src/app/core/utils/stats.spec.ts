import { Product } from '../interfaces/product';
import { Venta } from '../interfaces/venta';
import { bestMonth, groupStats, margin, roi, totalStats } from './stats';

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
});
