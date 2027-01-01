import { Component, computed, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { StatsTabsComponent } from '../../components/stats-tabs/stats-tabs';
import { categoryIcon } from '../../core/constants/categories';
import { Venta } from '../../core/interfaces/venta';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { StatsDataService } from '../../core/services/stats-data-service';
import { defaultYear, salesYears, yearSummary } from '../../core/utils/year';
import { CARD_HEIGHT, CARD_WIDTH, CardTopic, drawYearCard } from '../../core/utils/year-card';

/** The year in a few figures, and an image of it to share. */
@Component({
  selector: 'app-stats-year',
  imports: [StatsTabsComponent, EurPipe],
  templateUrl: './stats-year.html',
  styleUrl: './stats-year.scss',
})
export class StatsYear implements OnInit {
  private readonly statsData = inject(StatsDataService);
  private readonly notificationService = inject(NotificationService);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('card');

  readonly cardWidth = CARD_WIDTH;
  readonly cardHeight = CARD_HEIGHT;
  private readonly current = new Date().getFullYear();

  readonly loading = signal(true);
  private readonly sales = signal<Venta[]>([]);
  private readonly picked = signal<number | null>(null);
  /** Off to begin with: what you earn only goes on the image if you ask for it. */
  readonly amounts = signal(false);
  readonly topic = signal<CardTopic>('year');
  readonly topics: { key: CardTopic; label: string }[] = [
    { key: 'year', label: 'El año' },
    { key: 'star', label: 'Producto estrella' },
    { key: 'style', label: 'Tu estilo' },
  ];
  readonly categoryIcon = categoryIcon;
  /** Month being read on the chart; null is the best one. */
  readonly month = signal<number | null>(null);

  readonly years = computed(() => salesYears(this.sales()));
  readonly year = computed(() => this.picked() ?? defaultYear(this.years(), this.current));
  readonly ongoing = computed(() => this.year() === this.current);
  readonly summary = computed(() => (this.year() === null ? null : yearSummary(this.sales(), this.year()!)));
  readonly shownMonth = computed(() => {
    const summary = this.summary();
    return this.month() === null ? (summary?.bestMonth ?? null) : (summary?.months[this.month()!] ?? null);
  });
  /** Places as they stand on a podium: second, first, third. */
  readonly podium = computed(() =>
    [1, 0, 2].flatMap((i) => {
      const product = this.summary()?.podium[i];
      return product ? [{ ...product, place: i + 1 }] : [];
    }),
  );
  /** Change against the year before, in euros; nothing while the year is not over. */
  readonly versus = computed(() => {
    const summary = this.summary();
    return summary && summary.previous !== null && !this.ongoing() ? summary.benefit - summary.previous : null;
  });
  readonly maxMonth = computed(() => Math.max(0.01, ...(this.summary()?.months ?? []).map((month) => month.benefit)));

  /** Marks the last drawing asked for. */
  private drawing = {};

  constructor() {
    effect(() => {
      const ctx = this.canvas()?.nativeElement.getContext('2d');
      const summary = this.summary();
      if (!ctx || !summary) return;
      const options = { topic: this.topic(), amounts: this.amounts(), ongoing: this.ongoing() };
      const latest = (this.drawing = {});
      const draw = () => drawYearCard(ctx, summary, options);
      draw();
      // Again once its weights are in, unless something changed meanwhile
      Promise.all([500, 600, 700, 800].map((weight) => document.fonts.load(`${weight} 40px Figtree`))).then(
        () => latest === this.drawing && draw(),
        () => undefined,
      );
    });
  }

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

  pick(year: number) {
    this.picked.set(year);
    this.month.set(null);
  }

  date(iso: string): string {
    const [year, month, day] = iso.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
  }

  monthName(label: string): string {
    const index = this.summary()!.months.findIndex((month) => month.label === label);
    return new Date(2000, index).toLocaleDateString('es-ES', { month: 'long' });
  }

  height(amount: number): number {
    return Math.max(0, (amount / this.maxMonth()) * 100);
  }

  /** Opens the share menu of the phone; where there is none, downloads the image. */
  async share() {
    const canvas = this.canvas()?.nativeElement;
    const blob = canvas && (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png')));
    if (!blob) {
      this.notificationService.error('No se ha podido crear la imagen');
      return;
    }
    const file = new File([blob], `stockfast-${this.year()}-${this.topic()}.png`, { type: 'image/png' });
    const phone = window.matchMedia('(pointer: coarse)').matches;
    if (phone && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        // Closed without sharing: nothing else to do
        if ((error as DOMException).name === 'AbortError') return;
      }
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
}
