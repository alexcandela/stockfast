import { Component, computed, inject, OnInit, signal, WritableSignal } from '@angular/core';
import { SIMULATOR_TABS, StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { inputNumber } from '../../core/utils/form';
import { Habits, habits, snowball, SnowballInput } from '../../core/utils/simulator';

/** Where you would get by putting the profit back into stock. */
@Component({
  selector: 'app-sim-snowball',
  imports: [StatsTabsComponent, EurPipe],
  templateUrl: './sim-snowball.html',
  styleUrl: './sim-snowball.scss',
})
export class SimSnowball implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);

  readonly tabs = SIMULATOR_TABS;
  readonly loading = signal(true);
  readonly own = signal<Habits | null>(null);

  readonly start = signal<number | null>(200);
  readonly maxUnits = signal<number | null>(null);
  readonly reinvest = signal(100);
  readonly turnover = signal(50);
  readonly months = signal(12);
  /** Month being read on the chart; null is the last one. */
  readonly picked = signal<number | null>(null);

  private readonly input = computed<SnowballInput | null>(() => {
    const own = this.own();
    if (!own) return null;
    return {
      start: Math.max(0, this.start() ?? 0),
      rate: own.rate,
      turnover: this.turnover() / 100,
      reinvest: this.reinvest() / 100,
      maxUnits: Math.max(0, this.maxUnits() ?? own.bestMonthUnits),
      unitCost: own.unitCost,
      months: this.months(),
    };
  });

  readonly points = computed(() => (this.input() ? snowball(this.input()!) : []));
  readonly last = computed(() => this.points().at(-1) ?? null);
  readonly shown = computed(() => this.points()[this.picked() ?? -1] ?? this.last());
  readonly profit = computed(() => this.points().reduce((sum, point) => sum + point.profit, 0));
  readonly cappedFrom = computed(() => this.points().find((point) => point.capped)?.month ?? null);
  readonly doubledAt = computed(() => {
    const start = this.input()?.start ?? 0;
    return start > 0 ? (this.points().find((point) => point.working + point.pocket >= start * 2)?.month ?? null) : null;
  });
  readonly max = computed(() => Math.max(0.01, ...this.points().map((point) => point.working + point.pocket)));

  /** The same plan taking out everything, half or nothing. */
  readonly plans = computed(() => {
    const input = this.input();
    if (!input) return [];
    return [
      { label: 'Te lo quedas todo', reinvest: 0 },
      { label: 'Reinviertes la mitad', reinvest: 50 },
      { label: 'Lo reinviertes todo', reinvest: 100 },
    ].map((plan) => ({ ...plan, end: snowball({ ...input, reinvest: plan.reinvest / 100 }).at(-1)! }));
  });

  ngOnInit() {
    this.statsData.load().subscribe({
      next: ({ sales }) => {
        this.own.set(habits(sales));
        this.maxUnits.set(this.own()?.bestMonthUnits ?? null);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tus ventas');
      },
    });
  }

  setNum(target: WritableSignal<number | null>, event: Event) {
    const value = inputNumber(event);
    if (value !== undefined) target.set(value);
  }

  setRange(target: WritableSignal<number>, event: Event) {
    target.set(Number((event.target as HTMLInputElement).value));
  }

  setMonths(months: number) {
    this.months.set(months);
    this.picked.set(null);
  }

  height(amount: number): number {
    return Math.max(0, (amount / this.max()) * 100);
  }
}
