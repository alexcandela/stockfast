import { Product } from '../interfaces/product';
import { Venta } from '../interfaces/venta';

// Rows drawn while the list loads. Their data is covered: it only gives each cell a usual size.

export const PLACEHOLDER_PRODUCT = {
  name: 'Nombre del producto y su modelo',
  size: '42',
  quantity: 10,
  purchase_price: 10,
  shipping_cost_per_unit: 1,
  estimated_sale_price: 100,
  category_id: 1,
  category: { name: 'Accesorios' },
  purchase: { id: 10, purchase_date: '2026-01-01' },
} as unknown as Product;

export const PLACEHOLDER_SALE = {
  product: PLACEHOLDER_PRODUCT,
  sale_date: '2026-01-01',
  quantity: 1,
  purchase_price: 10,
  shipping_cost: 1,
  sale_price: 100,
  benefit: 89,
  benefitPercent: 89,
} as unknown as Venta;
