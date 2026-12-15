import { Component, computed, input, model } from '@angular/core';
import { Sort } from '../../core/utils/table';

/** Sortable table header: <th appSortTh="name" [(sort)]="sort">Nombre</th> */
@Component({
  selector: 'th[appSortTh]',
  template: `
    <button type="button" class="th-sort" (click)="toggle()">
      <ng-content /><span class="arrow" aria-hidden="true">{{ arrow() }}</span>
    </button>
  `,
  host: { scope: 'col', '[attr.aria-sort]': 'ariaSort()' },
})
export class SortTh {
  readonly key = input.required<string>({ alias: 'appSortTh' });
  readonly sort = model.required<Sort | null>();

  private readonly dir = computed(() => {
    const sort = this.sort();
    return sort?.key === this.key() ? sort.dir : 0;
  });
  readonly arrow = computed(() => (this.dir() === 0 ? '' : this.dir() === 1 ? '↑' : '↓'));
  readonly ariaSort = computed(() =>
    this.dir() === 0 ? null : this.dir() === 1 ? 'ascending' : 'descending',
  );

  toggle() {
    this.sort.set({ key: this.key(), dir: this.dir() === 1 ? -1 : 1 });
  }
}
