import { Product } from '../interfaces/product';
import { Venta } from '../interfaces/venta';
import {
  agencyInsights,
  best,
  dependence,
  lotInsights,
  months,
  priceTiers,
  productMap,
  sizeInsights,
  supplierInsights,
  weekdays,
} from './insights';
import { groupStats } from './stats';

const lot = (id: number, supplier: string, agency: string, shipping: number) => ({
  id,
  supplier_name: supplier,
  shipping_agency: agency,
  shipping_cost: `${shipping}`,
  purchase_date: '2026-01-01',
});

const product = (id: number, name: string, purchase: object, quantity: number, price = 10, estimated = 30) =>
  ({
    id,
    name,
    quantity,
    purchase_price: `${price}`,
    estimated_sale_price: `${estimated}`,
    shipping_cost_per_unit: '1',
    category_id: 3,
    purchase,
  }) as unknown as Product;

const sale = (item: Product, quantity: number, price: number, date = '2026-02-02') =>
  ({
    product: item,
    quantity,
    sale_price: `${price}`,
    sale_date: date,
    total_purchase_price: Number(item.purchase_price) * quantity,
    total_shipping_cost: quantity,
    benefit: (price - Number(item.purchase_price) - 1) * quantity,
  }) as unknown as Venta;

describe('insights', () => {
  const lotA = lot(1, 'Juan', 'Seur', 4);
  const lotB = lot(2, '', '', 5);
  // Lot A: 4 units, 2 sold at 30 and 2 left; lot B: 10 units, 1 sold
  const shoeA = product(1, 'New Balance 560 Negras', lotA, 2);
  const shoeB = product(2, 'New Balance 560 Blancas', lotB, 9, 5);
  const sales = [sale(shoeA, 2, 30, '2026-02-02'), sale(shoeB, 1, 20, '2026-02-08')];
  const stock = [shoeA, shoeB];
  const lots = lotInsights(sales, stock);
  const a = lots.find((l) => l.id === 1)!;
  const b = lots.find((l) => l.id === 2)!;

  it('rebuilds what each lot cost and how much is back', () => {
    expect(a.bought).toBe(4);
    expect(a.sold).toBe(2);
    expect(a.cost).toBe(44);
    expect(a.revenue).toBe(60);
    expect(a.recovered).toBeCloseTo(60 / 44, 6);
    expect(a.toRecover).toBe(0);
    expect(a.leftValue).toBe(60);
    expect(b.cost).toBe(55);
    expect(b.toRecover).toBe(35);
    expect(b.supplier).toBe('Sin proveedor');
  });

  it('counts a product sold out, which is no longer in stock', () => {
    const gone = product(3, 'Gorra', lot(3, 'Ana', 'Correos', 0), 0);
    const [only] = lotInsights([sale(gone, 3, 15)], []);
    expect(only.bought).toBe(3);
    expect(only.recovered).toBeCloseTo(1.5, 6);
  });

  it('groups lots by supplier, agency and size', () => {
    const suppliers = supplierInsights(lots);
    expect(suppliers[0].name).toBe('Juan');
    expect(suppliers[0].paid).toBe(1);
    const agencies = agencyInsights(lots);
    expect(agencies.map((g) => g.name)).toEqual(['Sin agencia', 'Seur']);
    const sizes = sizeInsights(lots);
    expect(sizes.map((s) => s.label)).toEqual(['4 a 9 unidades', '10 o más']);
  });

  it('puts models on the map, split by the medians', () => {
    const shirt = product(4, 'Camiseta', lot(4, 'Ana', '', 0), 0, 5);
    const ring = product(5, 'Anillo', lot(4, 'Ana', '', 0), 0, 5);
    const all = [...sales, sale(shirt, 5, 8), sale(ring, 1, 50)];
    const map = productMap(groupStats(all, stock, 'product'));
    const find = (name: string) => map.points.find((p) => p.name === name)!;
    expect(map.points.length).toBe(3);
    expect(find('New Balance 560').units).toBe(3);
    expect(find('Camiseta').quadrant).toBe('trap');
    expect(find('Anillo').quadrant).toBe('gem');
    expect(find('New Balance 560').quadrant).toBe('star');
  });

  it('measures how much depends on a few products and one supplier', () => {
    const result = dependence(groupStats(sales, stock, 'product'), supplierInsights(lots));
    expect(result.top3).toBe(1);
    expect(result.supplier).toBe('Juan');
    expect(result.supplierShare).toBeCloseTo(38 / 52, 6);
  });

  it('cuts price tiers by the user prices', () => {
    const many = [10, 12, 18, 25, 40, 60, 80, 150].map((price, i) => sale(product(10 + i, `P${i}`, lotA, 0, 5), 1, price));
    const tiers = priceTiers(many);
    expect(tiers.length).toBe(4);
    expect(tiers[0].label).toBe('Menos de 18 €');
    expect(tiers.reduce((sum, t) => sum + t.units, 0)).toBe(8);
    expect(priceTiers([sale(shoeA, 1, 30)]).map((t) => t.label)).toEqual(['Todos']);
  });

  it('adds sales by weekday and month', () => {
    // 2026-02-02 is a Monday, 2026-02-08 a Sunday
    const days = weekdays(sales);
    expect(days[0].units).toBe(2);
    expect(days[6].units).toBe(1);
    expect(months(sales)[1].units).toBe(3);
    expect(best(days, (d) => d.units)?.label).toBe('Lunes');
    expect(best([{ units: 0 }], (d) => d.units)).toBeNull();
  });
});
