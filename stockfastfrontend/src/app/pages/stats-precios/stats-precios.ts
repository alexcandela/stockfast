import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { best, historyDays, months, PriceTier, priceTiers, Slot, weekdays } from '../../core/utils/insights';

type Measure = 'units' | 'benefit';

/** In which price range you do best, and on which days and months you sell. */
@Component({
  selector: 'app-stats-precios',
  imports: [StatsTabsComponent, NgTemplateOutlet, EurPipe],
  templateUrl: './stats-precios.html',
  styleUrl: './stats-precios.scss',
})
export class StatsPrecios implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);

  readonly loading = signal(true);
  readonly tiers = signal<PriceTier[]>([]);
  readonly days = signal<Slot[]>([]);
  readonly months = signal<Slot[]>([]);
  /** Days between the first and the last sale: months need a whole year to compare. */
  readonly span = signal(0);
  readonly measure = signal<Measure>('units');

  readonly perUnit = (tier: PriceTier) => (tier.units ? tier.benefit / tier.units : 0);

  readonly topSeller = computed(() => best(this.tiers(), (tier) => tier.units));
  readonly topEarner = computed(() => best(this.tiers(), this.perUnit));
  readonly bestDay = computed(() => best(this.days(), (slot) => slot[this.measure()]));
  readonly bestMonth = computed(() => best(this.months(), (slot) => slot[this.measure()]));

  readonly maxTierUnits = computed(() => Math.max(1, ...this.tiers().map((tier) => tier.units)));
  readonly maxTierPerUnit = computed(() => Math.max(1, ...this.tiers().map(this.perUnit)));
  readonly totalUnits = computed(() => this.tiers().reduce((sum, tier) => sum + tier.units, 0));

  ngOnInit() {
    this.statsData.load().subscribe({
      next: ({ sales }) => {
        this.tiers.set(priceTiers(sales));
        this.days.set(weekdays(sales));
        this.months.set(months(sales));
        this.span.set(historyDays(sales));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tus ventas');
      },
    });
  }

  /** Height of a bar, 0 to 100, against the biggest of its chart. */
  height(slot: Slot, slots: Slot[]): number {
    const max = Math.max(...slots.map((s) => Math.max(0, s[this.measure()])));
    return max > 0 ? (Math.max(0, slot[this.measure()]) / max) * 100 : 0;
  }

  /** Amount for the top of a bar: no cents, and thousands as "1,2k", so twelve bars fit on a phone. */
  short(amount: number): string {
    const n = Math.round(amount);
    return Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1).replace('.', ',')}k €` : `${n} €`;
  }

  pct(part: number, total: number): number {
    return total > 0 ? Math.min(100, Math.max(0, (part / total) * 100)) : 0;
  }
}
