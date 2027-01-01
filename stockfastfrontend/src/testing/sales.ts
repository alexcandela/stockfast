import { Venta } from '../app/core/interfaces/venta';

/** Sale of `quantity` units bought at `cost` (plus 1 € of shipping) and sold at `price`. */
export const saleOf = (name: string, quantity: number, cost: number, price: number, date = '2026-02-02') =>
  ({
    product: { name, category_id: 3, quantity: 0, purchase: { id: 1, supplier_name: 'Juan' } },
    quantity,
    sale_price: `${price}`,
    sale_date: date,
    total_purchase_price: cost * quantity,
    total_shipping_cost: quantity,
    benefit: (price - cost - 1) * quantity,
  }) as unknown as Venta;
