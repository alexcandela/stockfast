import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import { PeriodFilter } from '../../components/period-filter/period-filter';
import { DailySales, GeneralData } from '../../core/interfaces/generaldata';
import { Stock } from '../../core/interfaces/stock';
import { EurPipe, PctPipe } from '../../core/pipes/format-pipes';
import { GeneralDataService } from '../../core/services/general-data-service';
import { NotificationService } from '../../core/services/notification-service';
import { StockService } from '../../core/services/stock-service';
import { SalesChartComponent } from './sales-chart-component/sales-chart-component';

const FILTER_KEY = 'stockfast_date_filter';
const PLACEHOLDER_TOP = [1, 2, 3, 4, 5].map((n) => ({ name: `Nombre del producto ${n}`, quantity: 1 }));

@Component({
  selector: 'app-general-component',
  imports: [NgTemplateOutlet, PeriodFilter, SalesChartComponent, RouterLink, EurPipe, PctPipe],
  templateUrl: './general-component.html',
  styleUrl: './general-component.scss',
})
export class GeneralComponent implements OnInit {
  private readonly generalDataService = inject(GeneralDataService);
  private readonly stockService = inject(StockService);
  private readonly notificationService = inject(NotificationService);

  readonly loading = signal(true);
  readonly loadingStock = signal(true);
  readonly filter = signal(this.getSavedFilter());
  readonly data = signal<GeneralData | null>(null);
  readonly stock = signal<Stock | null>(null);

  readonly chartData = computed<DailySales[]>(() => this.data()?.data ?? []);
  /** The comparison with the previous month only exists when a month is selected. */
  readonly isMonth = computed(() => this.filter().includes('-'));

  readonly top = computed(() => {
    // First load: five rows to fill the list while it arrives
    if (this.loading() && !this.data()) return PLACEHOLDER_TOP;
    return this.data()?.numeroVentas?.top ?? [];
  });

  private request?: Subscription;

  ngOnInit(): void {
    this.loadData(this.filter());
    this.stockService.getStockData().pipe(finalize(() => this.loadingStock.set(false))).subscribe({
      next: (res) => this.stock.set(res.data),
      error: () => this.notificationService.error('Error al obtener los datos de stock'),
    });
  }

  onFilterSelected(filter: string) {
    localStorage.setItem(FILTER_KEY, filter);
    this.filter.set(filter);
    this.loadData(filter);
  }

  private loadData(filter: string) {
    // A slow previous request must not overwrite the period selected last
    this.request?.unsubscribe();
    this.loading.set(true);

    this.request = this.generalDataService.getGeneralData(filter).subscribe({
      next: (res) => {
        this.data.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.data.set(null);
        this.loading.set(false);
        this.notificationService.error(err.error?.message ?? 'Error al obtener los datos');
      },
    });
  }

  private getSavedFilter(): string {
    const now = new Date();
    const month = `${now.getMonth() + 1}`.padStart(2, '0');
    return localStorage.getItem(FILTER_KEY) ?? `${now.getFullYear()}-${month}`;
  }
}
