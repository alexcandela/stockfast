import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { agencyInsights, LotInsight, lotInsights, sizeInsights, supplierInsights } from '../../core/utils/insights';

type Filter = 'all' | 'paid' | 'unpaid';
type Sort = 'recovered' | 'pending' | 'recent';

const SORTS: Record<Sort, (a: LotInsight, b: LotInsight) => number> = {
  recovered: (a, b) => b.recovered - a.recovered,
  pending: (a, b) => b.toRecover - a.toRecover,
  recent: (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
};

/** Which lots have paid for themselves, and which suppliers, agencies and sizes pay off. */
@Component({
  selector: 'app-stats-lotes',
  imports: [StatsTabsComponent, EurPipe, DatePipe],
  templateUrl: './stats-lotes.html',
  styleUrl: './stats-lotes.scss',
})
export class StatsLotes implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);

  readonly loading = signal(true);
  private readonly lots = signal<LotInsight[]>([]);
  readonly filter = signal<Filter>('all');
  readonly sort = signal<Sort>('pending');

  readonly suppliers = computed(() => supplierInsights(this.lots()));
  readonly agencies = computed(() => agencyInsights(this.lots()));
  readonly sizes = computed(() => sizeInsights(this.lots()));

  readonly summary = computed(() => {
    const lots = this.lots();
    const paid = lots.filter((lot) => lot.recovered >= 1);
    const bought = lots.reduce((sum, lot) => sum + lot.bought, 0);
    const unpaid = lots.length - paid.length;
    return {
      lots: lots.length,
      paid: paid.length,
      unpaid,
      toRecover: lots.reduce((sum, lot) => sum + lot.toRecover, 0),
      freeProfit: paid.reduce((sum, lot) => sum + lot.leftValue, 0),
      freeUnits: paid.reduce((sum, lot) => sum + lot.left, 0),
      shippingPerUnit: bought ? lots.reduce((sum, lot) => sum + lot.shipping, 0) / bought : null,
    };
  });

  readonly list = computed(() =>
    this.lots()
      .filter((lot) => this.filter() === 'all' || lot.recovered >= 1 === (this.filter() === 'paid'))
      .sort(SORTS[this.sort()]),
  );

  ngOnInit() {
    this.statsData.load().subscribe({
      next: ({ sales, stock }) => {
        this.lots.set(lotInsights(sales, stock));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tus lotes');
      },
    });
  }

  setSort(event: Event) {
    this.sort.set((event.target as HTMLSelectElement).value as Sort);
  }

  /** Bar width, 0 to 100. */
  pct(part: number, total: number): number {
    return total > 0 ? Math.min(100, Math.max(0, (part / total) * 100)) : 0;
  }

  perUnit(amount: number, units: number): number | null {
    return units ? amount / units : null;
  }
}
