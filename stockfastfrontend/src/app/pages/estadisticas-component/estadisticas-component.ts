import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { BuscadorComponent } from '../../components/buscador-component/buscador-component';
import { SkeletonComponent } from '../../components/skeleton-component/skeleton-component';
import { categoryIcon } from '../../core/constants/categories';
import { Product } from '../../core/interfaces/product';
import { Venta } from '../../core/interfaces/venta';
import { EurPipe, PctPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { ProductService } from '../../core/services/product-service';
import { SaleService } from '../../core/services/sale-service';
import { bestMonth, GroupBy, groupStats, margin, roi, Stats, totalStats } from '../../core/utils/stats';
import { normalize } from '../../core/utils/table';
import { SalesChartComponent } from '../general-component/sales-chart-component/sales-chart-component';

const SORTS: Record<string, (stats: Stats) => number> = {
  benefit: (s) => s.benefit,
  revenue: (s) => s.revenue,
  units: (s) => s.units,
  roi: (s) => roi(s) ?? -Infinity,
};

/** Profit, revenue and costs of one product or lot, or of all of them. */
@Component({
  selector: 'app-estadisticas-component',
  imports: [BuscadorComponent, SkeletonComponent, SalesChartComponent, DatePipe, EurPipe, PctPipe],
  templateUrl: './estadisticas-component.html',
  styleUrl: './estadisticas-component.scss',
})
export class EstadisticasComponent implements OnInit {
  private readonly saleService = inject(SaleService);
  private readonly productService = inject(ProductService);
  private readonly notificationService = inject(NotificationService);

  readonly categoryIcon = categoryIcon;
  readonly loading = signal(true);
  private readonly sales = signal<Venta[]>([]);
  private readonly stock = signal<Product[]>([]);

  readonly by = signal<GroupBy>('product');
  /** "YYYY", or empty for all the history */
  readonly year = signal('');
  readonly search = signal('');
  readonly status = signal('');
  readonly sort = signal('benefit');
  private readonly selectedKey = signal<string | null>(null);

  readonly years = computed(() =>
    [...new Set(this.sales().map((sale) => `${sale.sale_date}`.slice(0, 4)))].sort().reverse(),
  );

  private readonly periodSales = computed(() =>
    this.sales().filter((sale) => `${sale.sale_date}`.startsWith(this.year())),
  );
  private readonly groups = computed(() => groupStats(this.periodSales(), this.stock(), this.by()));

  readonly all = computed(() =>
    totalStats(this.periodSales(), this.stock(), this.by() === 'lot' ? 'Todos los lotes' : 'Todos los productos'),
  );

  readonly rows = computed(() => {
    const term = normalize(this.search());
    const value = SORTS[this.sort()];
    return this.groups()
      .filter((group) => normalize(`${group.name} ${group.detail}`).includes(term))
      .filter((group) => !this.status() || group.stockUnits > 0 === (this.status() === 'stock'))
      .sort((a, b) => value(b) - value(a));
  });

  /** What the figures show: the chosen row, or everything. */
  readonly current = computed(
    () => this.groups().find((group) => group.key === this.selectedKey()) ?? this.all(),
  );
  readonly roi = computed(() => roi(this.current()));
  readonly margin = computed(() => margin(this.current()));
  readonly bestMonth = computed(() => bestMonth(this.current()));
  readonly lastSale = computed(() => {
    const dates = this.current().sales.map((sale) => `${sale.sale_date}`).sort();
    return dates[dates.length - 1] ?? null;
  });
  readonly chartData = computed(() =>
    this.current().sales.map((sale) => ({ sale_date: `${sale.sale_date}`, quantity: sale.benefit })),
  );

  ngOnInit() {
    forkJoin({ sales: this.saleService.getSales(), stock: this.productService.getProducts() }).subscribe({
      next: ({ sales, stock }) => {
        this.sales.set(sales.data);
        this.stock.set(stock.products);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener las estadísticas');
      },
    });
  }

  select(key: string | null) {
    this.selectedKey.set(key);
    // Tablet and phone: the list is below the figures. On desktop the document does not scroll.
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  groupBy(by: GroupBy) {
    this.by.set(by);
    this.selectedKey.set(null);
  }

  /** Average of an amount per sold unit. */
  perUnit(amount: number): number | null {
    const { units } = this.current();
    return units ? amount / units : null;
  }
}
