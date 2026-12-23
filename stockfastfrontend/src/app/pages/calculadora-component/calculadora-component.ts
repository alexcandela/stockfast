import { Component, computed, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { Router } from '@angular/router';
import { CATEGORIES, categoryIcon } from '../../core/constants/categories';
import { Product } from '../../core/interfaces/product';
import { Purchase } from '../../core/interfaces/purchase';
import { Venta } from '../../core/interfaces/venta';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { SaleService } from '../../core/services/sale-service';
import { CalcItem, calculate, History, productHistory, splitPrice } from '../../core/utils/calculator';
import { today } from '../../core/utils/table';

interface Row {
  name: string;
  quantity: number | null;
  /** Price you plan to sell each unit at; empty uses your usual price. */
  sale: number | null;
  categoryId: number | null;
}

interface Resolved extends Row {
  history: History;
  category: number | null;
  item: CalcItem | null;
}

const emptyRow = (): Row => ({ name: '', quantity: 1, sale: null, categoryId: null });
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Before buying: "I buy it for this and sell it for that", and what you would earn. */
@Component({
  selector: 'app-calculadora-component',
  imports: [EurPipe],
  templateUrl: './calculadora-component.html',
  styleUrl: './calculadora-component.scss',
})
export class CalculadoraComponent implements OnInit {
  private readonly saleService = inject(SaleService);
  private readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);

  readonly categories = CATEGORIES;
  readonly categoryIcon = categoryIcon;
  readonly loading = signal(true);
  private readonly sales = signal<Venta[]>([]);

  readonly rows = signal<Row[]>([emptyRow()]);
  readonly price = signal<number | null>(null);
  readonly shipping = signal<number | null>(null);
  readonly fee = signal<number | null>(null);
  readonly packaging = signal<number | null>(null);
  readonly wanted = signal<number | null>(null);

  /** Names you have sold, to pick from while typing. */
  readonly names = computed(() => [...new Set(this.sales().map((sale) => sale.product.name.trim()))].sort());

  readonly resolved = computed<Resolved[]>(() =>
    this.rows().map((row) => {
      const history = productHistory(row.name, this.sales());
      const category = row.categoryId ?? history.categoryId;
      const sale = row.sale ?? history.avg;
      const quantity = row.quantity ?? 0;
      const item =
        row.name.trim() && sale !== null && quantity > 0
          ? {
              quantity,
              sale,
              low: history.low,
            }
          : null;
      return { ...row, history, category, item };
    }),
  );

  readonly items = computed(() => this.resolved().flatMap((row) => (row.item ? [row.item] : [])));
  /** Products written down with no sale price and no history to take it from. */
  readonly missing = computed(() => this.resolved().filter((row) => row.name.trim() && !row.item).length);

  readonly result = computed(() =>
    this.items().length && this.price() !== null
      ? calculate(this.items(), {
          price: this.price()!,
          shipping: this.shipping() ?? 0,
          fee: this.fee() ?? 0,
          packaging: this.packaging() ?? 0,
          wanted: this.wanted(),
        })
      : null,
  );

  /** Bar of the result: what you pay against what you get back, in % of the bigger one. */
  readonly bar = computed(() => {
    const r = this.result();
    if (!r) return null;
    const total = Math.max(r.invested, r.income, 0.01);
    return {
      paid: (Math.min(r.invested, Math.max(r.income, 0)) / total) * 100,
      gap: (Math.abs(r.profit) / total) * 100,
    };
  });

  ngOnInit() {
    this.saleService.getSales().subscribe({
      next: (sales) => {
        this.sales.set(sales.data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tu historial de ventas');
      },
    });
  }

  /** Value of a number input; empty is null. Undefined while half typed ("12,"), to leave it alone. */
  private num(event: Event): number | null | undefined {
    const input = event.target as HTMLInputElement;
    if (input.validity?.badInput) return undefined;
    return input.value === '' ? null : Number(input.value);
  }

  setNum(target: WritableSignal<number | null>, event: Event) {
    const value = this.num(event);
    if (value !== undefined) target.set(value);
  }

  setRowNum(index: number, key: 'quantity' | 'sale' | 'categoryId', event: Event) {
    const value = this.num(event);
    if (value !== undefined) this.update(index, { [key]: value });
  }

  setName(index: number, event: Event) {
    this.update(index, { name: (event.target as HTMLInputElement).value });
  }

  update(index: number, change: Partial<Row>) {
    this.rows.update((rows) => rows.map((row, i) => (i === index ? { ...row, ...change } : row)));
  }

  addRow() {
    this.rows.update((rows) => [...rows, emptyRow()]);
  }

  remove(index: number) {
    this.rows.update((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== index) : [emptyRow()]));
  }

  /** Opens "Añadir lote" filled in: products, purchase price split among them and shipping. */
  createLot() {
    const rows = this.resolved().filter((row) => row.item);
    if (!this.result() || !rows.length) return;
    if (rows.some((row) => !row.category)) {
      this.notificationService.warning('Elige la categoría de cada producto');
      return;
    }
    const prices = splitPrice(
      rows.map((row) => row.item!),
      this.price()!,
    );
    const lot: Purchase = {
      supplier_name: '',
      shipping_agency: '',
      shipping_cost: this.shipping() ?? 0,
      purchase_date: today(),
      products: rows.map(
        (row, i) =>
          ({
            name: row.name.trim(),
            quantity: row.item!.quantity,
            size: null,
            purchase_price: prices[i],
            estimated_sale_price: round2(row.item!.sale),
            category_id: row.category!,
          }) as unknown as Product,
      ),
    };
    this.router.navigate(['/addlote'], { state: { lot } });
  }
}
