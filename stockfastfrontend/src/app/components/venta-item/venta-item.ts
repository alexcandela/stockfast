import { DatePipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { categoryIcon } from '../../core/constants/categories';
import { Sale } from '../../core/interfaces/sale';
import { Venta } from '../../core/interfaces/venta';
import { Reveal } from '../../core/directives/reveal';
import { EurPipe, PctPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { SaleService } from '../../core/services/sale-service';
import { CustomValidators } from '../../core/validators/custom-validators';

/** Sales table row with its inline forms: edit and delete. */
@Component({
  selector: 'tbody[app-venta-item]',
  imports: [FormsModule, ReactiveFormsModule, Reveal, DatePipe, EurPipe, PctPipe],
  templateUrl: './venta-item.html',
})
export class VentaItem {
  private readonly fb = inject(FormBuilder);
  private readonly saleService = inject(SaleService);
  private readonly notificationService = inject(NotificationService);

  readonly venta = input.required<Venta>();
  readonly categoryIcon = categoryIcon;
  readonly removed = output<number>();
  readonly updated = output<Venta>();

  readonly activeForm = signal<'edit' | 'delete' | null>(null);
  readonly saving = signal(false);

  readonly editForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    sale_price: [null as number | null, [Validators.required, Validators.min(0)]],
    quantity: [null as number | null, [Validators.required, Validators.min(1)]],
    sale_date: ['', [Validators.required, CustomValidators.fechaAnteriorValidator()]],
  });

  toggleForm(form: 'edit' | 'delete') {
    if (this.activeForm() === form) {
      this.activeForm.set(null);
      return;
    }
    const { product, sale_price, quantity, sale_date } = this.venta();
    this.editForm.reset({
      name: product.name,
      sale_price,
      quantity,
      sale_date: `${sale_date}`.slice(0, 10),
    });
    this.activeForm.set(form);
  }

  deleteVenta() {
    this.saving.set(true);
    this.saleService.deleteSale(this.venta().id).subscribe({
      next: () => {
        this.notificationService.success('Venta eliminada correctamente');
        this.removed.emit(this.venta().id);
      },
      error: () => this.fail('Error al eliminar la venta'),
    });
  }

  editSale() {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    const changes = this.editForm.getRawValue() as unknown as Partial<Sale> & { name: string };

    this.saving.set(true);
    this.saleService.updateSale(this.venta().id, changes).subscribe({
      next: (res) => {
        this.saving.set(false);
        this.activeForm.set(null);
        this.notificationService.success('Venta actualizada correctamente');
        // The API returns the sale with its profit already recalculated
        this.updated.emit(res.venta);
      },
      error: (err) =>
        this.fail(
          err.error?.type === 'insufficient_stock'
            ? err.error.message
            : 'Error al actualizar la venta',
        ),
    });
  }

  private fail(message: string) {
    this.saving.set(false);
    this.notificationService.error(message);
  }
}
