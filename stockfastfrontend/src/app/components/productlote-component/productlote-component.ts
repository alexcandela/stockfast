import { Component, computed, input, output } from '@angular/core';
import { CATEGORIES, categoryIcon } from '../../core/constants/categories';
import { Product } from '../../core/interfaces/product';
import { EurPipe } from '../../core/pipes/format-pipes';

/** Row of a product that is still not saved, inside the new lot table. */
@Component({
  selector: 'tr[app-productlote-component]',
  imports: [EurPipe],
  templateUrl: './productlote-component.html',
})
export class ProductloteComponent {
  readonly product = input.required<Product>();
  readonly categoryIcon = categoryIcon;
  readonly removed = output<void>();

  readonly category = computed(
    () => CATEGORIES.find((c) => c.id === this.product().category_id)?.name ?? 'Sin categoría',
  );
}
