import { Component, computed, ElementRef, inject, input, output, signal } from '@angular/core';
import { NgApexchartsModule } from 'ng-apexcharts';
import { DailySales } from '../../../core/interfaces/generaldata';
import { EurPipe } from '../../../core/pipes/format-pipes';
import { ThemeService } from '../../../core/services/theme-service';
import { previousPeriod } from '../../../core/utils/period';
import { today } from '../../../core/utils/table';

interface Point {
  /** "YYYY-MM-DD" or "YYYY-MM" */
  key: string;
  x: string;
  /** Null for the days still to come */
  y: number | null;
  title: string;
}

// 'always' groups 4 digits too (3.000), which es-ES skips by default
const WHOLE = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);

type View = 'lines' | 'columns';
const VIEW_KEY = 'stockfast_chart';

const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

@Component({
  selector: 'app-sales-chart-component',
  imports: [NgApexchartsModule],
  templateUrl: './sales-chart-component.html',
  styleUrl: './sales-chart-component.scss',
  host: { '[style.--line]': "money() ? 'var(--positive)' : 'var(--chart)'" },
})
export class SalesChartComponent {
  private readonly themeService = inject(ThemeService);
  private drawings = 0;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly eur = new EurPipe();

  readonly data = input.required<DailySales[]>();
  /** "YYYY-MM" (one point per day), "YYYY" or "total" (one point per month) */
  readonly filter = input.required<string>();

  /** The amounts are euros of profit instead of sold units. */
  readonly money = input(false);

  /** Same data for the period before, to compare. Empty: no comparison. */
  readonly previous = input<DailySales[]>([]);

  /** Clicking a month opens it day by day. */
  readonly drill = input(false);
  readonly periodSelected = output<string>();

  readonly byDay = computed(() => this.filter().includes('-'));
  readonly canDrill = computed(() => this.drill() && !this.byDay());

  /** Lines or columns, remembered for the next visit. */
  readonly view = signal<View>(localStorage.getItem(VIEW_KEY) === 'columns' ? 'columns' : 'lines');
  /** Draws the previous period next to this one. */
  readonly compare = signal(false);
  readonly previousFilter = computed(() => previousPeriod(this.filter()));
  readonly hasPrevious = computed(() => this.previous().length > 0 && this.previousFilter() !== null);
  readonly comparing = computed(() => this.compare() && this.hasPrevious());
  readonly name = computed(() => this.periodName(this.filter()));
  readonly previousName = computed(() => this.periodName(this.previousFilter() ?? ''));

  readonly points = computed(() => this.toPoints(this.data(), this.filter()));
  /** Matched by position: day 5 with day 5, March with March. */
  private readonly previousPoints = computed(() =>
    this.hasPrevious() ? this.toPoints(this.previous(), this.previousFilter()!) : [],
  );

  // Dates are handled as plain "YYYY-MM-DD" text: going through Date/UTC shifts the day in Spain
  private toPoints(data: DailySales[], filter: string): Point[] {
    const units = new Map<string, number>();
    const keyLength = filter.includes('-') ? 10 : 7;
    for (const { sale_date, quantity } of data) {
      const key = sale_date.slice(0, keyLength);
      units.set(key, (units.get(key) ?? 0) + quantity);
    }
    // Future days are unknown, not zero
    const now = today().slice(0, keyLength);
    const keys = this.periods([...units.keys()].sort(), filter);
    const manyYears = keys[0]?.slice(0, 4) !== keys[keys.length - 1]?.slice(0, 4);
    return keys.map((key) => ({
      key,
      x: this.label(key, manyYears),
      y: units.get(key) ?? (key > now ? null : 0),
      title: this.longLabel(key),
    }));
  }

  /** Everything in the chosen period. */
  readonly total = computed(() => this.data().reduce((sum, { quantity }) => sum + quantity, 0));
  readonly totalLabel = computed(() => {
    const filter = this.filter();
    if (filter === 'total') return 'en todos los años';
    return `en ${this.byDay() ? this.longLabel(filter) : filter}`;
  });

  /** "3 unidades menos que en noviembre". A period still open is compared up to the same day. */
  readonly difference = computed(() => {
    if (!this.hasPrevious()) return '';
    const points = this.points();
    const passed = points.filter((p) => p.y !== null).length;
    const open = passed < points.length;
    const before = (open ? this.previousPoints().slice(0, passed) : this.previousPoints()).reduce((sum, p) => sum + (p.y ?? 0), 0);
    // Cents, so adding decimals does not leave a difference of 0.0000001
    const diff = Math.round((this.total() - before) * 100) / 100;
    const than = `que en ${this.previousName().toLowerCase()}${open ? ' a estas alturas' : ''}`;
    if (!diff) return `Lo mismo ${than}`;
    return `${this.amount(Math.abs(diff), false)} ${diff > 0 ? 'más' : 'menos'} ${than}`;
  });

  readonly series = computed<any[]>(() => {
    const points = this.points();
    const before = this.previousPoints();
    return [
      { name: this.name(), data: points },
      ...(this.comparing()
        ? [{ name: this.previousName(), data: points.map(({ x }, i) => ({ x, y: before[i]?.y ?? null })) }]
        : []),
    ];
  });

  /**
   * Everything ApexCharts needs, in one object. The template draws a new chart in a new element
   * each time it changes: when reused, a chart already destroyed can still redraw itself (its
   * resize timer is not cancelled) and paint the old view over the new one.
   */
  readonly options = computed<any>(() => {
    // ApexCharts paints fixed colors: read the tokens again when the theme changes
    this.themeService.theme();
    const token = (name: string) => this.themeService.token(name);
    const money = this.money();
    const colors = {
      line: token(money ? '--positive' : '--chart'),
      columnEnd: token(money ? '--chart-column-money' : '--chart-column'),
      loss: token('--negative'),
      before: token('--text-3'),
      beforeColumn: token('--chart-axis'),
      surface: token('--pop'),
      grid: token('--chart-grid'),
      text: token('--text-3'),
      value: token('--text'),
    };
    const points = this.points();
    const comparing = this.comparing();
    const shared = {
      id: ++this.drawings,
      series: this.series(),
      legend: { show: false },
      states: { hover: { filter: { type: 'none' } }, active: { filter: { type: 'none' } } },
      tooltip: this.tooltip(points, comparing ? this.previousPoints() : []),
      xaxis: this.xaxis(points, colors.text),
      yaxis: this.yaxis(colors.text),
    };
    const chart = {
      height: '100%',
      fontFamily: 'inherit',
      toolbar: { show: false },
      zoom: { enabled: false },
      // Its own animation also runs on every resize: rise() only plays when there is something new
      animations: { enabled: false },
      events: { mounted: (drawn: { el: HTMLElement }) => this.rise(drawn.el, shared.yaxis) },
    };

    if (this.view() === 'columns') {
      const many = points.length > 20;
      const best = Math.max(...points.map((p) => p.y ?? 0));
      const bestIndex = best > 0 ? points.findIndex((p) => p.y === best) : -1;
      return {
        ...shared,
        chart: { ...chart, type: 'bar' },
        colors: [colors.line, colors.beforeColumn],
        plotOptions: {
          bar: {
            columnWidth: comparing ? '74%' : many ? '62%' : '54%',
            borderRadius: comparing && many ? 2 : many ? 4 : 7,
            borderRadiusApplication: 'end',
            dataLabels: { position: 'top' },
            colors: {
              ranges: [{ from: -1e9, to: -0.001, color: colors.loss }],
              // Faint full-height column behind each day, so days without sales are not a hole
              backgroundBarColors: comparing ? [] : [colors.grid],
              backgroundBarOpacity: 0.45,
              backgroundBarRadius: many ? 4 : 7,
            },
          },
        },
        stroke: { width: 0 },
        fill: {
          type: comparing ? ['gradient', 'solid'] : 'gradient',
          gradient: { type: 'vertical', shadeIntensity: 0, gradientToColors: [colors.columnEnd], opacityFrom: 1, opacityTo: 1, stops: [0, 100] },
        },
        // Only the best one carries its figure; the rest show it on hover
        dataLabels: {
          enabled: !comparing && bestIndex >= 0,
          offsetY: -22,
          formatter: (_: number, { dataPointIndex }: { dataPointIndex: number }) =>
            dataPointIndex === bestIndex ? `${WHOLE.format(best)}${money ? ' €' : ''}` : '',
          style: { fontSize: '13px', fontWeight: 700, colors: [colors.value] },
          background: { enabled: false },
        },
        grid: { borderColor: colors.grid, strokeDashArray: 4, padding: { left: 4, right: 8 } },
        xaxis: { ...shared.xaxis, crosshairs: { show: false } },
      };
    }

    const last = points.filter((p) => p.y !== null).length - 1;
    return {
      ...shared,
      chart: { ...chart, type: 'area' },
      colors: [colors.line, colors.before],
      plotOptions: {},
      // Smooth, but never above or below the real figures
      stroke: { curve: 'monotoneCubic', width: [3, 2], dashArray: [0, 5], lineCap: 'round' },
      fill: {
        type: ['gradient', 'solid'],
        opacity: [1, 0],
        gradient: { type: 'vertical', shadeIntensity: 0, opacityFrom: 0.42, opacityTo: 0.02, stops: [0, 100] },
      },
      dataLabels: { enabled: false },
      // Dots only on hover, plus a fixed one where the line ends
      markers: {
        size: 0,
        colors: [colors.line, colors.before],
        strokeColors: colors.surface,
        // Any stroke here would also cut the line at the hidden dots
        strokeWidth: 0,
        hover: { size: 6 },
        discrete:
          last < 0
            ? []
            : [{ seriesIndex: 0, dataPointIndex: last, size: 6, fillColor: colors.line, strokeColor: colors.surface }],
      },
      grid: { borderColor: colors.grid, strokeDashArray: 4, padding: { left: 12, right: 16 } },
      xaxis: {
        ...shared.xaxis,
        crosshairs: { width: 1, stroke: { color: colors.text, width: 1, dashArray: 0 } },
      },
    };
  });

  /** What was on screen the last time it rose. */
  private risen: { data?: DailySales[]; view?: View; compare?: boolean; start: number } = { start: 0 };

  /**
   * Columns grow from zero one after another; lines, all at once. Only with new data or
   * another view: the period changes before its data arrives, and the one before arrives later, so
   * those redraws carry on from where the animation was.
   */
  private rise(el: HTMLElement, { min, max }: { min: number; max: number }) {
    const [data, view, compare] = [this.data(), this.view(), this.compare()];
    const last = this.risen;
    const now = performance.now();
    if (last.data !== data || last.view !== view || last.compare !== compare) this.risen = { data, view, compare, start: now };
    const elapsed = now - this.risen.start;
    if (elapsed > 1000 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const height = (el.querySelector('.apexcharts-grid') as SVGGraphicsElement | null)?.getBBox().height ?? 0;
    const zero = (height * max) / (max - min);
    const from = { transform: `translateY(${zero}px) scaleY(0) translateY(${-zero}px)` };
    const to = { transform: `translateY(${zero}px) scaleY(1) translateY(${-zero}px)` };
    const easing = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
    const play = (target: Element, frames: Keyframe[], timing: KeyframeAnimationOptions) => {
      target.animate(frames, { ...timing, fill: 'backwards' }).currentTime = elapsed;
    };
    const columns = el.querySelectorAll('.apexcharts-bar-area');
    const count = this.points().length;
    columns.forEach((column) => {
      const delay = (Number(column.getAttribute('j')) / count) * 400;
      play(column, [from, to], { duration: 500, delay, easing });
    });
    el.querySelectorAll('.apexcharts-area').forEach((line) => play(line, [from, to], { duration: 700, easing }));
    // The figure on the best column and the dot at the end of the line wait for them
    el.querySelectorAll('.apexcharts-datalabels, .apexcharts-series-markers').forEach((mark) =>
      play(mark, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: columns.length ? 800 : 600 }),
    );
  }

  private tooltip(points: Point[], previous: Point[]) {
    const row = (kind: string, { title, y }: Point) =>
      `<p class="${kind}"><strong>${y === null ? 'Aún no ha llegado' : this.amount(y)}</strong><span>${title}</span></p>`;
    return {
      shared: true,
      intersect: false,
      custom: ({ dataPointIndex: i }: { dataPointIndex: number }) => {
        this.hover(i);
        const point = points[i];
        if (!point) return '';
        const hint = this.canDrill() && point.y !== null ? '<small>Haz clic para ver sus días</small>' : '';
        return `<div class="chart-tip">${row('now', point)}${previous[i] ? row('before', previous[i]) : ''}${hint}</div>`;
      },
    };
  }

  private xaxis(points: Point[], color: string) {
    // Names that fit at any width: 1, 5, 10… for days, up to 12 months
    const step = points.length > 12 ? Math.ceil(points.length / 6) : 1;
    const shown = new Set(
      points.filter((_, i) => (this.byDay() ? i === 0 || (i + 1) % 5 === 0 : i % step === 0)).map((p) => p.x),
    );
    return {
      type: 'category',
      axisTicks: { show: false },
      axisBorder: { show: false },
      labels: {
        rotate: 0,
        hideOverlappingLabels: false,
        formatter: (value: string) => (shown.has(`${value}`) ? value : ''),
        style: { colors: color, fontSize: '12px' },
      },
      tooltip: { enabled: false },
    };
  }

  private yaxis(color: string) {
    const values: number[] = this.series().flatMap((s: { data: { y: number | null }[] }) => s.data.map((p) => p.y ?? 0));
    // Round marks (1, 2 or 5 × 10…), never decimals, with some room above the highest value.
    // At least up to 4, so a month with single sales does not look like big peaks
    const high = Math.max(4, Math.max(...values) * 1.05);
    const low = Math.min(0, ...values);
    const raw = Math.max(1, (high - low) / 5);
    const power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].find((n) => n * power >= raw)! * power;
    const max = Math.ceil(high / step) * step;
    const min = Math.floor(low / step) * step;
    return {
      min,
      max,
      tickAmount: Math.round((max - min) / step),
      labels: {
        formatter: (value: number) => `${WHOLE.format(value)}${this.money() ? ' €' : ''}`,
        style: { colors: color, fontSize: '12px' },
      },
    };
  }

  setView(view: View) {
    this.view.set(view);
    localStorage.setItem(VIEW_KEY, view);
  }

  /** Point under the cursor, set by the tooltip. */
  private hovered = -1;

  /** Called from the tooltip: the other columns step back. */
  private hover(index: number) {
    this.hovered = index;
    this.host.querySelectorAll('.apexcharts-bar-area').forEach((column) => {
      column.classList.toggle('dimmed', index >= 0 && column.getAttribute('j') !== `${index}`);
    });
  }

  leave() {
    this.hover(-1);
  }

  /** With a finger, the first tap has to show the figures, so only the mouse opens the month. */
  openMonth(event: Event) {
    const point = this.points()[this.hovered];
    if (!this.canDrill() || !point || point.y === null || (event as PointerEvent).pointerType === 'touch') return;
    this.periodSelected.emit(point.key);
  }

  amount(value: number, signed = true): string {
    if (this.money()) return this.eur.transform(value, signed);
    return `${WHOLE.format(value)} ${value === 1 ? 'unidad' : 'unidades'}`;
  }

  /** Every day of the month, or every month in range, so gaps show as zero. */
  private periods(keys: string[], filter: string): string[] {
    const pad = (n: number) => `${n}`.padStart(2, '0');

    if (filter.includes('-')) {
      const [year, month] = filter.split('-').map(Number);
      const days = new Date(year, month, 0).getDate();
      return Array.from({ length: days }, (_, i) => `${filter}-${pad(i + 1)}`);
    }
    if (filter !== 'total') {
      return Array.from({ length: 12 }, (_, i) => `${filter}-${pad(i + 1)}`);
    }
    if (!keys.length) return [];

    const months: string[] = [];
    let [year, month] = keys[0].split('-').map(Number);
    const last = keys[keys.length - 1];
    for (let key = keys[0]; key <= last; key = `${year}-${pad(month)}`) {
      months.push(key);
      if (++month > 12) {
        month = 1;
        year++;
      }
    }
    // A single point is not a line: start one month before
    if (months.length === 1) {
      const [y, m] = months[0].split('-').map(Number);
      months.unshift(m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`);
    }
    return months;
  }

  private label(key: string, withYear: boolean): string {
    const [year, month, day] = key.split('-');
    if (day) return `${Number(day)}`;
    const name = MONTHS[Number(month) - 1];
    return withYear ? `${name} ${year.slice(2)}` : name;
  }

  /** "Diciembre", "2026" or "Todos los años" */
  private periodName(filter: string): string {
    if (filter === 'total') return 'Todos los años';
    const month = MONTH_NAMES[Number(filter.split('-')[1]) - 1];
    return month ? month[0].toUpperCase() + month.slice(1) : filter;
  }

  /** "12 de diciembre" or "diciembre de 2026" */
  private longLabel(key: string): string {
    const [year, month, day] = key.split('-');
    const name = MONTH_NAMES[Number(month) - 1];
    return day ? `${Number(day)} de ${name}` : `${name} de ${year}`;
  }
}
