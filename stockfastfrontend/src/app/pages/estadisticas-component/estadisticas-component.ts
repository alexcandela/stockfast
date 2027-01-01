import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { BuscadorComponent } from '../../components/buscador-component/buscador-component';
import { StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { categoryIcon } from '../../core/constants/categories';
import { Product } from '../../core/interfaces/product';
import { Venta } from '../../core/interfaces/venta';
import { EurPipe, PctPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { bestMonth, GroupBy, groupStats, margin, mergeStats, productTree, roi, Stats, StatsNode } from '../../core/utils/stats';
import { normalize } from '../../core/utils/table';
import { SalesChartComponent } from '../general-component/sales-chart-component/sales-chart-component';

const SORTS: Record<string, (stats: Stats) => number> = {
  benefit: (s) => s.benefit,
  revenue: (s) => s.revenue,
  units: (s) => s.units,
  roi: (s) => roi(s) ?? -Infinity,
};

const sortTree = (nodes: StatsNode[], value: (stats: Stats) => number): StatsNode[] =>
  [...nodes]
    .sort((a, b) => value(b.stats) - value(a.stats))
    .map((node) => ({ ...node, children: sortTree(node.children, value) }));

/** Profit, revenue and costs of one product or lot, or of all of them. */
@Component({
  selector: 'app-estadisticas-component',
  imports: [BuscadorComponent, StatsTabsComponent, SalesChartComponent, DatePipe, EurPipe, PctPipe],
  templateUrl: './estadisticas-component.html',
  styleUrl: './estadisticas-component.scss',
})
export class EstadisticasComponent implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);

  readonly categoryIcon = categoryIcon;
  readonly loading = signal(true);
  readonly placeholders = Array.from({ length: 12 }, (_, i) => i);
  private readonly sales = signal<Venta[]>([]);
  private readonly stock = signal<Product[]>([]);

  readonly by = signal<GroupBy>('product');
  /** "YYYY", or empty for all the history */
  readonly year = signal('');
  readonly search = signal('');
  readonly status = signal('');
  readonly sort = signal('benefit');
  private readonly selectedKey = signal<string | null>(null);
  /** Product groups showing their variants */
  private readonly expanded = signal(new Set<string>());

  readonly years = computed(() =>
    [...new Set(this.sales().map((sale) => `${sale.sale_date}`.slice(0, 4)))].sort().reverse(),
  );

  private readonly periodSales = computed(() =>
    this.sales().filter((sale) => `${sale.sale_date}`.startsWith(this.year())),
  );
  private readonly groups = computed(() => groupStats(this.periodSales(), this.stock(), this.by()));

  /** First row of the list: everything it shows, e.g. every variant of the brand searched. */
  readonly all = computed(() => {
    const term = this.search().trim();
    const noun = this.by() === 'lot' ? 'lotes' : 'productos';
    const name = term
      ? `Resultados de «${term}»`
      : `Todos los ${noun}${this.status() ? (this.status() === 'stock' ? ' con stock' : ' sin stock') : ''}`;
    return mergeStats(this.rows(), name);
  });

  readonly rows = computed(() => {
    const term = normalize(this.search());
    const value = SORTS[this.sort()];
    return this.groups()
      .filter((group) => normalize(`${group.name} ${group.detail}`).includes(term))
      .filter((group) => !this.status() || group.stockUnits > 0 === (this.status() === 'stock'))
      .sort((a, b) => value(b) - value(a));
  });

  /** Products go inside groups by the words their names share ("New Balance 560" > "Negras"). */
  private readonly tree = computed(() => {
    const nodes =
      this.by() === 'lot'
        ? this.rows().map((stats) => ({ stats, label: stats.name, children: [] }))
        : productTree(this.rows());
    return sortTree(nodes, SORTS[this.sort()]);
  });

  private readonly nodes = computed(() => {
    const byKey = new Map<string, StatsNode>();
    const add = (nodes: StatsNode[]) =>
      nodes.forEach((node) => {
        byKey.set(node.stats.key, node);
        add(node.children);
      });
    add(this.tree());
    return byKey;
  });

  /** The list as shown: open groups followed by their variants. A search opens them all. */
  readonly list = computed(() => {
    const showAll = this.search().trim() !== '';
    const items: { node: StatsNode; depth: number; open: boolean }[] = [];
    const walk = (nodes: StatsNode[], depth: number) =>
      nodes.forEach((node) => {
        const open = node.children.length > 0 && (showAll || this.expanded().has(node.stats.key));
        items.push({ node, depth, open });
        if (open) walk(node.children, depth + 1);
      });
    walk(this.tree(), 0);
    return items;
  });

  /** What the figures show: the chosen row, or everything. */
  readonly current = computed(
    () =>
      this.nodes().get(this.selectedKey() ?? '')?.stats ??
      this.groups().find((group) => group.key === this.selectedKey()) ??
      this.all(),
  );
  readonly roi = computed(() => roi(this.current()));
  readonly margin = computed(() => margin(this.current()));
  readonly bestMonth = computed(() => bestMonth(this.current()));
  readonly lastSale = computed(() => {
    const dates = this.current().sales.map((sale) => `${sale.sale_date}`).sort();
    return dates[dates.length - 1] ?? null;
  });
  readonly chartData = computed(() => this.toDaily(this.current().sales));
  /**
   * The year before, for the chart. Only for one product or lot, or for the whole list: groups
   * of variants and the stock filter depend on what there is this year, so they do not compare.
   */
  readonly previousData = computed(() => {
    if (!this.year()) return [];
    const before = `${Number(this.year()) - 1}`;
    const key = this.current().key;
    if (!key && this.status()) return [];
    const term = normalize(this.search());
    const groups = groupStats(this.sales().filter((sale) => `${sale.sale_date}`.startsWith(before)), [], this.by());
    return this.toDaily(
      groups
        .filter((group) => (key ? group.key === key : normalize(`${group.name} ${group.detail}`).includes(term)))
        .flatMap((group) => group.sales),
    );
  });

  ngOnInit() {
    this.statsData.load().subscribe({
      next: ({ sales, stock }) => {
        this.sales.set(sales);
        this.stock.set(stock);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener las estadísticas');
      },
    });
  }

  private toDaily(sales: Venta[]) {
    return sales.map((sale) => ({ sale_date: `${sale.sale_date}`, quantity: sale.benefit }));
  }

  select(key: string | null) {
    this.selectedKey.set(key);
    // Tablet and phone: the list is below the figures. On desktop the document does not scroll.
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** A group opens to show its variants; clicking it again once chosen closes it. */
  pick({ stats, children }: StatsNode) {
    if (!children.length) return this.select(stats.key);
    const expanded = new Set(this.expanded());
    if (!expanded.has(stats.key)) expanded.add(stats.key);
    else if (this.selectedKey() === stats.key) expanded.delete(stats.key);
    this.expanded.set(expanded);
    // No scrolling up here: the variants just opened are in the list
    this.selectedKey.set(stats.key);
  }

  /** After a search or filter the figures show everything the list shows. */
  showResults() {
    this.selectedKey.set(null);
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
