import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { categoryIcon } from '../../core/constants/categories';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import {
  dependence,
  Dependence,
  lotInsights,
  MapPoint,
  ProductMap,
  productMap,
  Quadrant,
  supplierInsights,
} from '../../core/utils/insights';
import { groupStats } from '../../core/utils/stats';

export const QUADRANTS: Record<Quadrant, { label: string; tip: string }> = {
  star: { label: 'Estrellas', tip: 'Dejan mucho y se venden mucho: no te quedes sin ellos' },
  gem: { label: 'Joyas', tip: 'Dejan mucho pero vendes pocos: prueba a tener más' },
  trap: { label: 'Trampas', tip: 'Se venden mucho pero dejan poco: sube el precio o cómpralos más baratos' },
  dud: { label: 'Para olvidar', tip: 'Ni dejan ni se venden: piénsatelo antes de volver a comprarlos' },
};

/** Room around the map, in % of its size. */
const PAD = 7;

/** Products by units sold and profit per unit, and what depends on a few of them. */
@Component({
  selector: 'app-stats-productos',
  imports: [StatsTabsComponent, EurPipe],
  templateUrl: './stats-productos.html',
  styleUrl: './stats-productos.scss',
})
export class StatsProductos implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);

  readonly quadrants = QUADRANTS;
  readonly order: Quadrant[] = ['star', 'gem', 'trap', 'dud'];
  readonly categoryIcon = categoryIcon;
  readonly loading = signal(true);
  readonly map = signal<ProductMap>({ points: [], units: 0, perUnit: 0, hidden: 0, minUnits: 1 });
  readonly dependence = signal<Dependence | null>(null);
  readonly selectedKey = signal<string | null>(null);
  /** Quadrant highlighted on the map, from the legend. */
  readonly focus = signal<Quadrant | null>(null);

  readonly count = computed(() => {
    const count = { star: 0, gem: 0, trap: 0, dud: 0 };
    for (const point of this.map().points) count[point.quadrant]++;
    return count;
  });

  /** Good products you have run out of. */
  readonly restock = computed(() =>
    this.map()
      .points.filter((p) => (p.quadrant === 'star' || p.quadrant === 'gem') && p.stockUnits === 0)
      .sort((a, b) => b.benefit - a.benefit),
  );

  readonly traps = computed(() =>
    this.map()
      .points.filter((p) => p.quadrant === 'trap')
      .sort((a, b) => b.units - a.units),
  );

  readonly selected = computed(() => this.map().points.find((p) => p.key === this.selectedKey()) ?? null);

  /** Scales: units on a log axis (a few products sell far more), profit on a linear one. */
  private readonly scale = computed(() => {
    const points = this.map().points;
    const maxUnits = Math.max(2, ...points.map((p) => p.units));
    const pers = points.map((p) => p.perUnit);
    const low = Math.min(0, ...pers);
    const high = Math.max(1, ...pers);
    const x = (units: number) => PAD + (Math.log(units) / Math.log(maxUnits)) * (100 - 2 * PAD);
    const y = (per: number) => 100 - PAD - ((per - low) / (high - low)) * (100 - 2 * PAD);
    const maxBenefit = Math.max(1, ...points.map((p) => Math.abs(p.benefit)));
    const size = (benefit: number) => 12 + Math.sqrt(Math.abs(benefit) / maxBenefit) * 22;
    return { x, y, size, zero: y(0), showZero: low < 0 };
  });

  readonly dots = computed(() => {
    const { x, y, size } = this.scale();
    return this.map()
      .points.map((point) => ({ point, left: x(point.units), top: y(point.perUnit), size: size(point.benefit) }))
      // Big dots first, so small ones stay on top and clickable
      .sort((a, b) => b.size - a.size);
  });

  readonly lines = computed(() => {
    const { x, y, zero, showZero } = this.scale();
    const map = this.map();
    return { x: map.points.length ? x(Math.max(1, map.units)) : 50, y: map.points.length ? y(map.perUnit) : 50, zero, showZero };
  });

  ngOnInit() {
    this.statsData.load().subscribe({
      next: ({ sales, stock }) => {
        const groups = groupStats(sales, stock, 'product');
        this.map.set(productMap(groups));
        this.dependence.set(dependence(groups, supplierInsights(lotInsights(sales, stock))));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tus productos');
      },
    });
  }

  select(point: MapPoint) {
    this.selectedKey.set(this.selectedKey() === point.key ? null : point.key);
  }

  toggleFocus(quadrant: Quadrant) {
    this.focus.set(this.focus() === quadrant ? null : quadrant);
  }
}
