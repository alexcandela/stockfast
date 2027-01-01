import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { SIMULATOR_TABS, StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { inputNumber } from '../../core/utils/form';
import { best, PriceTier } from '../../core/utils/insights';
import { budgetOptions, costTiers } from '../../core/utils/simulator';

/** Sales a range needs before its averages mean something. */
const ENOUGH = 5;

/** The same money in cheap or in dear products, with what each kind has left you. */
@Component({
  selector: 'app-sim-budget',
  imports: [StatsTabsComponent, EurPipe],
  templateUrl: './sim-budget.html',
  styleUrl: './sim-budget.scss',
})
export class SimBudget implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);

  readonly tabs = SIMULATOR_TABS;
  readonly enough = ENOUGH;
  readonly presets = [50, 100, 200, 500];
  readonly loading = signal(true);
  private readonly tiers = signal<PriceTier[]>([]);
  readonly budget = signal<number | null>(200);
  readonly unsold = signal(0);

  readonly options = computed(() => budgetOptions(this.tiers(), Math.max(0, this.budget() ?? 0), this.unsold()));
  readonly winner = computed(() => best(this.options(), (option) => option.profit));
  /** The range that earns the most with each sale: less work for the same money. */
  readonly easiest = computed(() => best(this.options(), (option) => (option.sold ? option.profit / option.sold : 0)));
  readonly maxProfit = computed(() => Math.max(0.01, ...this.options().map((option) => option.profit)));

  ngOnInit() {
    this.statsData.load().subscribe({
      next: ({ sales }) => {
        this.tiers.set(costTiers(sales));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tus ventas');
      },
    });
  }

  setBudget(event: Event) {
    const value = inputNumber(event);
    if (value !== undefined) this.budget.set(value);
  }

  setUnsold(event: Event) {
    this.unsold.set(Number((event.target as HTMLInputElement).value));
  }
}
