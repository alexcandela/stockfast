import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { categoryIcon } from '../../core/constants/categories';
import { Product } from '../../core/interfaces/product';
import { Venta } from '../../core/interfaces/venta';
import { EurPipe } from '../../core/pipes/format-pipes';
import { Authservice } from '../../core/services/authservice';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { inputNumber } from '../../core/utils/form';
import { earnAt, huntList, HuntRules, ManualPrey, maxPay, Prey } from '../../core/utils/hunt';
import { models } from '../../core/utils/insights';
import { groupStats } from '../../core/utils/stats';
import { normalize } from '../../core/utils/table';

type Filter = 'all' | 'pinned' | 'out' | 'manual';

/** What is kept in this browser: there is no table for it in the API. */
interface Saved {
  manual: ManualPrey[];
  pinned: string[];
  wanted: number | null;
  shipping: number | null;
}

/** Models worth buying and the most to pay for each, to check while looking for bargains. */
@Component({
  selector: 'app-hunt-list',
  imports: [EurPipe],
  templateUrl: './hunt-list.html',
  styleUrl: './hunt-list.scss',
})
export class HuntList implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);
  private readonly storageKey = `stockfast_hunt_${inject(Authservice).getUsername() ?? ''}`;

  readonly categoryIcon = categoryIcon;
  readonly loading = signal(true);
  private readonly sales = signal<Venta[]>([]);
  private readonly stock = signal<Product[]>([]);

  readonly manual = signal<ManualPrey[]>([]);
  readonly pinned = signal<ReadonlySet<string>>(new Set());
  /** Empty uses the suggestion. */
  readonly wanted = signal<number | null>(null);
  readonly shipping = signal<number | null>(null);
  readonly careful = signal(false);

  readonly search = signal('');
  readonly filter = signal<Filter>('all');
  /** Price they ask for each model, by key. */
  readonly asked = signal<Record<string, number | null>>({});

  readonly adding = signal(false);
  readonly newName = signal('');
  readonly newPrice = signal<number | null>(null);

  private readonly prey = computed(() => huntList(models(groupStats(this.sales(), this.stock(), 'product')), this.manual()));

  /** Half of what a unit usually leaves you, and the shipping it usually pays. */
  readonly suggested = computed(() => {
    const units = this.sales().reduce((sum, sale) => sum + sale.quantity, 0);
    const benefit = this.sales().reduce((sum, sale) => sum + Number(sale.benefit), 0);
    const shipping = this.sales().reduce((sum, sale) => sum + Number(sale.total_shipping_cost), 0);
    return units
      ? { wanted: Math.max(1, Math.round(benefit / units / 2)), shipping: Math.round((shipping / units) * 100) / 100 }
      : { wanted: 5, shipping: 0 };
  });
  readonly rules = computed<HuntRules>(() => ({
    wanted: this.wanted() ?? this.suggested().wanted,
    shipping: this.shipping() ?? this.suggested().shipping,
    careful: this.careful(),
  }));

  readonly filters = computed<{ key: Filter; label: string; count: number }[]>(() => {
    const count = (filter: Filter) => this.prey().filter((prey) => this.matches(prey, filter)).length;
    return [
      { key: 'all', label: 'Todos', count: count('all') },
      { key: 'pinned', label: 'Fijados', count: count('pinned') },
      { key: 'out', label: 'Sin stock', count: count('out') },
      { key: 'manual', label: 'Añadidos', count: count('manual') },
    ];
  });

  /** Pinned first, then the ones that leave room to pay more. */
  readonly list = computed(() => {
    const words = normalize(this.search()).split(/\s+/).filter(Boolean);
    return this.prey()
      .filter((prey) => this.matches(prey, this.filter()) && words.every((word) => normalize(prey.name).includes(word)))
      .map((prey) => {
        const asked = this.asked()[prey.key] ?? null;
        return {
          ...prey,
          pinned: this.pinned().has(prey.key),
          max: Math.floor(maxPay(prey, this.rules()) * 100 + 1e-6) / 100,
          asked,
          earn: asked === null ? null : earnAt(prey, this.rules(), asked),
        };
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.max - a.max);
  });

  ngOnInit() {
    this.restore();
    this.statsData.load().subscribe({
      next: ({ sales, stock }) => {
        this.sales.set(sales);
        this.stock.set(stock);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener tus ventas');
      },
    });
  }

  private matches(prey: Prey, filter: Filter): boolean {
    if (filter === 'pinned') return this.pinned().has(prey.key);
    if (filter === 'out') return !prey.manual && prey.stock === 0;
    if (filter === 'manual') return prey.manual;
    return true;
  }

  private restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) ?? '{}') as Partial<Saved>;
      this.manual.set(saved.manual ?? []);
      this.pinned.set(new Set(saved.pinned ?? []));
      this.wanted.set(saved.wanted ?? null);
      this.shipping.set(saved.shipping ?? null);
    } catch {
      // Nothing saved, or unreadable: start empty
    }
  }

  private save() {
    const saved: Saved = {
      manual: this.manual(),
      pinned: [...this.pinned()],
      wanted: this.wanted(),
      shipping: this.shipping(),
    };
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(saved));
    } catch {
      this.notificationService.error('No se ha podido guardar la lista en este dispositivo');
    }
  }

  setRule(key: 'wanted' | 'shipping', event: Event) {
    const value = inputNumber(event);
    if (value === undefined) return;
    this[key].set(value);
    this.save();
  }

  setAsked(key: string, event: Event) {
    const value = inputNumber(event);
    if (value !== undefined) this.asked.update((asked) => ({ ...asked, [key]: value }));
  }

  setNewPrice(event: Event) {
    const value = inputNumber(event);
    if (value !== undefined) this.newPrice.set(value);
  }

  text(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  togglePin(key: string) {
    this.pinned.update((pinned) => {
      const next = new Set(pinned);
      if (!next.delete(key)) next.add(key);
      return next;
    });
    this.save();
  }

  add(event: Event) {
    event.preventDefault();
    const name = this.newName().trim();
    const price = this.newPrice();
    if (!name || !price || price <= 0) {
      this.notificationService.warning('Escribe el modelo y a cuánto lo venderías');
      return;
    }
    if (this.prey().some((prey) => normalize(prey.name) === normalize(name))) {
      this.notificationService.warning('Ese modelo ya está en la lista');
      return;
    }
    this.manual.update((manual) => [{ name, price }, ...manual]);
    this.save();
    this.newName.set('');
    this.newPrice.set(null);
    this.adding.set(false);
    this.filter.set('all');
    this.search.set('');
  }

  remove(prey: Prey) {
    this.manual.update((manual) => manual.filter((item) => normalize(item.name) !== normalize(prey.name)));
    this.pinned.update((pinned) => new Set([...pinned].filter((key) => key !== prey.key)));
    this.save();
  }
}
