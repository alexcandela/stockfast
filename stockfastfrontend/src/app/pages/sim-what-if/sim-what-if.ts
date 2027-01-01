import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { SIMULATOR_TABS, StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { Venta } from '../../core/interfaces/venta';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { models } from '../../core/utils/insights';
import { Change, NO_CHANGE, whatIf } from '../../core/utils/simulator';
import { groupStats } from '../../core/utils/stats';

type Period = 'all' | 'year';

/** Your past sales again, with one thing changed. */
@Component({
  selector: 'app-sim-what-if',
  imports: [StatsTabsComponent, EurPipe],
  templateUrl: './sim-what-if.html',
  styleUrl: './sim-what-if.scss',
})
export class SimWhatIf implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);

  readonly tabs = SIMULATOR_TABS;
  readonly loading = signal(true);
  private readonly sales = signal<Venta[]>([]);
  readonly period = signal<Period>('all');
  readonly change = signal<Change>(NO_CHANGE);
  /** Product the sliders change; null is all of them. */
  readonly scope = signal<string | null>(null);
  readonly removed = signal<ReadonlySet<string>>(new Set());

  readonly products = computed(() => {
    const from = new Date();
    from.setFullYear(from.getFullYear() - 1);
    const start = from.toLocaleDateString('sv');
    const sales = this.sales().filter((sale) => this.period() === 'all' || `${sale.sale_date}`.slice(0, 10) >= start);
    return models(groupStats(sales, [], 'product')).sort((a, b) => b.benefit - a.benefit);
  });
  /** The chosen product may have no sales in the chosen period. */
  readonly activeScope = computed(() => (this.products().some(({ key }) => key === this.scope()) ? this.scope() : null));
  readonly result = computed(() => whatIf(this.products(), this.change(), this.activeScope(), this.removed()));
  readonly diff = computed(() => Math.round((this.result().after - this.result().before) * 100) / 100);
  readonly touched = computed(() => this.removed().size > 0 || Object.values(this.change()).some(Boolean));

  /** How far the euro sliders go: about a third of the usual price. */
  readonly limit = computed(() => {
    const scope = this.activeScope();
    const products = this.products().filter(({ key }) => scope === null || key === scope);
    const units = products.reduce((sum, { units }) => sum + units, 0);
    const revenue = products.reduce((sum, { revenue }) => sum + revenue, 0);
    return Math.max(5, Math.round((units ? revenue / units : 0) * 0.3));
  });

  readonly levers: { key: 'price' | 'cost' | 'shipping'; label: string }[] = [
    { key: 'price', label: 'Precio de venta, por unidad' },
    { key: 'cost', label: 'Lo que te cuesta, por unidad' },
    { key: 'shipping', label: 'Envío de compra, por unidad' },
  ];

  readonly ideas = [
    { label: 'Vender 2 € más caro', apply: () => this.start({ price: 2 }) },
    { label: 'Comprar 1 € más barato', apply: () => this.start({ cost: -1 }) },
    { label: 'Quitar los que menos dejan', apply: () => this.dropWorst() },
  ];

  ngOnInit() {
    this.statsData.load().subscribe({
      next: ({ sales }) => {
        this.sales.set(sales);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tus ventas');
      },
    });
  }

  set(key: keyof Change, event: Event) {
    const value = Number((event.target as HTMLInputElement).value);
    this.change.update((change) => ({ ...change, [key]: value }));
  }

  setScope(event: Event) {
    this.scope.set((event.target as HTMLSelectElement).value || null);
    // The sliders have another reach now
    this.change.set(NO_CHANGE);
  }

  toggle(key: string) {
    this.removed.update((removed) => {
      const next = new Set(removed);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  private start(change: Partial<Change>) {
    this.reset();
    this.change.set({ ...NO_CHANGE, ...change });
  }

  /** Drops the products that leave less than half of your average per unit. */
  private dropWorst() {
    this.reset();
    const average = this.result().perUnitBefore ?? 0;
    this.removed.set(
      new Set(
        this.products()
          .filter(({ benefit, units }) => benefit / units < average / 2)
          .map(({ key }) => key),
      ),
    );
    if (!this.removed().size) this.notificationService.success('Ninguno de tus productos deja mucho menos que tu media');
  }

  reset() {
    this.change.set(NO_CHANGE);
    this.scope.set(null);
    this.removed.set(new Set());
  }

  /** Width of a bar, against the bigger of both profits. */
  width(amount: number): number {
    const max = Math.max(this.result().before, this.result().after, 0.01);
    return Math.max(0, (amount / max) * 100);
  }
}
