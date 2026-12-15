import { Component, computed, inject, input, output } from '@angular/core';
import { Authservice } from '../../core/services/authservice';

/**
 * Month + year filter. The value is "YYYY-MM", "YYYY" or "total".
 * The Free plan can only pick the current and the previous month.
 */
@Component({
  selector: 'app-period-filter',
  templateUrl: './period-filter.html',
  styleUrl: './period-filter.scss',
})
export class PeriodFilter {
  readonly value = input.required<string>();
  readonly valueChange = output<string>();

  private readonly isFree = inject(Authservice).getUserPlan() === 'Free';
  private readonly now = new Date();

  readonly year = computed(() => (this.value() === 'total' ? '' : this.value().split('-')[0]));
  readonly month = computed(() => this.value().split('-')[1] ?? '');

  readonly years = Array.from({ length: 6 }, (_, i) => `${this.now.getFullYear() - i}`);

  readonly months = Array.from({ length: 12 }, (_, i) => {
    const name = new Date(2000, i).toLocaleString('es', { month: 'long' });
    const current = this.now.getMonth();
    const allowed = i === current || i === (current + 11) % 12;
    return {
      value: `${i + 1}`.padStart(2, '0'),
      label: name.charAt(0).toUpperCase() + name.slice(1),
      locked: this.isFree && !allowed,
    };
  });

  selectMonth(month: string) {
    const year = this.year() || `${this.now.getFullYear()}`;
    this.valueChange.emit(month ? `${year}-${month}` : this.year() || 'total');
  }

  selectYear(year: string) {
    if (!year) {
      this.valueChange.emit('total');
    } else {
      this.valueChange.emit(this.month() ? `${year}-${this.month()}` : year);
    }
  }
}
