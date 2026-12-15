import { Component, computed, inject, input } from '@angular/core';
import { NgApexchartsModule } from 'ng-apexcharts';
import { DailySales } from '../../../core/interfaces/generaldata';
import { EurPipe } from '../../../core/pipes/format-pipes';
import { ThemeService } from '../../../core/services/theme-service';
import { today } from '../../../core/utils/table';

const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];
const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

@Component({
  selector: 'app-sales-chart-component',
  imports: [NgApexchartsModule],
  templateUrl: './sales-chart-component.html',
  styleUrl: './sales-chart-component.scss',
})
export class SalesChartComponent {
  private readonly themeService = inject(ThemeService);
  private readonly eur = new EurPipe();

  readonly data = input.required<DailySales[]>();
  /** "YYYY-MM" (one point per day), "YYYY" or "total" (one point per month) */
  readonly filter = input.required<string>();

  /** The amounts are euros of profit instead of sold units. */
  readonly money = input(false);

  readonly byDay = computed(() => this.filter().includes('-'));

  // Dates are handled as plain "YYYY-MM-DD" text: going through Date/UTC shifts the day in Spain
  private readonly points = computed(() => {
    const units = new Map<string, number>();
    const keyLength = this.byDay() ? 10 : 7;
    for (const { sale_date, quantity } of this.data()) {
      const key = sale_date.slice(0, keyLength);
      units.set(key, (units.get(key) ?? 0) + quantity);
    }
    // The line stops today: future days are unknown, not zero
    const now = today().slice(0, keyLength);
    let total = 0;
    const keys = this.periods([...units.keys()].sort());
    const manyYears = keys[0]?.slice(0, 4) !== keys[keys.length - 1]?.slice(0, 4);
    return keys.map((key) => {
      const sold = units.get(key) ?? (key > now ? null : 0);
      total += sold ?? 0;
      return {
        x: this.label(key, manyYears),
        // A month adds up day after day; years compare one month with another
        y: sold !== null && this.byDay() ? total : sold,
        sold,
        title: this.longLabel(key),
      };
    });
  });

  /** Everything in the chosen period. */
  readonly total = computed(() => this.data().reduce((sum, { quantity }) => sum + quantity, 0));
  readonly totalLabel = computed(() => {
    const filter = this.filter();
    if (filter === 'total') return 'Total de todos los años';
    return `Total de ${this.byDay() ? this.longLabel(filter) : filter}`;
  });
  readonly series = computed<any>(() => [{ name: 'Ventas', data: this.points() }]);

  // ApexCharts paints fixed colors: read the tokens again when the theme changes
  private readonly palette = computed(() => {
    this.themeService.theme();
    const token = (name: string) => this.themeService.token(name);
    return {
      line: token(this.money() ? '--positive' : '--chart'),
      surface: token('--surface'),
      grid: token('--border'),
      axis: token('--border-strong'),
      text: token('--text-3'),
    };
  });

  readonly chart: any = {
    type: 'area',
    height: '100%',
    fontFamily: 'inherit',
    toolbar: { show: false },
    zoom: { enabled: false },
    animations: { enabled: false },
  };
  readonly stroke: any = { curve: 'smooth', width: 3, lineCap: 'round' };
  readonly fill: any = {
    type: 'gradient',
    gradient: { shadeIntensity: 0, opacityFrom: 0.5, opacityTo: 0.02, stops: [0, 100] },
  };
  readonly dataLabels = { enabled: false };
  readonly colors = computed(() => [this.palette().line]);
  readonly grid = computed<any>(() => ({ borderColor: this.palette().grid, padding: { left: 12, right: 16 } }));

  /** Dots only on hover, plus a fixed one at the end of the line. */
  readonly markers = computed<any>(() => {
    const { line, surface } = this.palette();
    const last = this.points().filter((p) => p.y !== null).length - 1;
    return {
      size: 0,
      colors: [line],
      strokeColors: surface,
      // Any stroke here would also cut the line at the hidden dots
      strokeWidth: 0,
      hover: { size: 7 },
      discrete: last < 0 ? [] : [{ seriesIndex: 0, dataPointIndex: last, size: 6, fillColor: line, strokeColor: surface }],
    };
  });

  readonly tooltip = computed<any>(() => {
    const points = this.points();
    return {
      custom: ({ dataPointIndex }: { dataPointIndex: number }) => {
        const { title, y, sold } = points[dataPointIndex];
        const detail = this.byDay() ? `${title} · ${sold ? `+${sold}` : 'sin ventas'} ese día` : title;
        return `<div class="chart-tip"><strong>${this.amount(y ?? 0)}</strong><span>${detail}</span></div>`;
      },
    };
  });

  readonly xaxis = computed<any>(() => ({
    type: 'category',
    tickAmount: this.byDay() ? 10 : Math.min(this.points().length > 12 ? 6 : 11, this.points().length - 1),
    axisTicks: { show: false },
    axisBorder: { show: false },
    crosshairs: { stroke: { color: this.palette().axis, width: 1, dashArray: 0 } },
    labels: { rotate: 0, hideOverlappingLabels: true, style: { colors: this.palette().text, fontSize: '12px' } },
    tooltip: { enabled: false },
  }));
  // 31 day labels do not fit on a phone
  readonly responsive: any = [{ breakpoint: 720, options: { xaxis: { tickAmount: 6 } } }];

  readonly yaxis = computed<any>(() => {
    // At least 4 lines, so a month with single sales does not look like big peaks
    const values = this.points().map((p) => p.y ?? 0);
    const top = Math.max(4, ...values.map((value) => value + 1));
    return {
      // Profit can be negative
      min: Math.min(0, ...values) < 0 ? undefined : 0,
      forceNiceScale: true,
      // With few units, one line per unit: the automatic scale would use decimals
      ...(top <= 6 && !this.money() ? { max: top, tickAmount: top, forceNiceScale: false } : {}),
      labels: {
        formatter: (value: number) => `${Math.round(value)}${this.money() ? ' €' : ''}`,
        style: { colors: this.palette().text, fontSize: '12px' },
      },
    };
  });

  amount(value: number): string {
    if (this.money()) return this.eur.transform(value, true);
    return `${value} ${value === 1 ? 'unidad' : 'unidades'}`;
  }

  /** Every day of the month, or every month in range, so gaps show as zero. */
  private periods(keys: string[]): string[] {
    const filter = this.filter();
    const pad = (n: number) => `${n}`.padStart(2, '0');

    if (this.byDay()) {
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

  /** "12 de diciembre" or "diciembre de 2026" */
  private longLabel(key: string): string {
    const [year, month, day] = key.split('-');
    const name = MONTH_NAMES[Number(month) - 1];
    return day ? `${Number(day)} de ${name}` : `${name} de ${year}`;
  }
}
