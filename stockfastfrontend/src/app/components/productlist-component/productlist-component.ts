import { DatePipe } from '@angular/common';
import { Component, inject, input, output, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { CATEGORIES, categoryIcon } from '../../core/constants/categories';
import { Product } from '../../core/interfaces/product';
import { Sale } from '../../core/interfaces/sale';
import { Reveal } from '../../core/directives/reveal';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { ProductService } from '../../core/services/product-service';
import { SaleService } from '../../core/services/sale-service';
import { today } from '../../core/utils/table';
import { CustomValidators } from '../../core/validators/custom-validators';

type RowForm = 'sale' | 'edit' | 'delete';

/** Stock table row with its inline forms: register sale, edit and delete. */
@Component({
  selector: 'tbody[app-productlist-component]',
  imports: [FormsModule, ReactiveFormsModule, Reveal, DatePipe, EurPipe],
  templateUrl: './productlist-component.html',
})
export class ProductlistComponent {
  private readonly fb = inject(FormBuilder);
  private readonly saleService = inject(SaleService);
  private readonly productService = inject(ProductService);
  private readonly notificationService = inject(NotificationService);

  readonly product = input.required<Product>();
  readonly categoryIcon = categoryIcon;
  readonly removed = output<number>();
  readonly updated = output<Product>();

  readonly categories = CATEGORIES;
  readonly activeForm = signal<RowForm | null>(null);
  readonly saving = signal(false);

  readonly saleForm = this.fb.group({
    sale_price: [null as number | null, [Validators.required, Validators.min(0)]],
    quantity: [1 as number | null, [Validators.required, Validators.min(1)]],
    sale_date: ['', [Validators.required, CustomValidators.fechaAnteriorValidator()]],
  });

  readonly editForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    quantity: [null as number | null, [Validators.required, Validators.min(1)]],
    purchase_price: [null as number | null, [Validators.required, Validators.min(0)]],
    estimated_sale_price: [null as number | null, [Validators.required, Validators.min(0)]],
    category_id: [null as number | null, [Validators.required]],
  });

  toggleForm(form: RowForm) {
    if (this.activeForm() === form) {
      this.activeForm.set(null);
      return;
    }
    const product = this.product();

    if (form === 'sale') {
      this.saleForm.controls.quantity.setValidators([
        Validators.required,
        Validators.min(1),
        Validators.max(product.quantity),
      ]);
      this.saleForm.reset({ quantity: 1, sale_date: today() });
    }
    if (form === 'edit') {
      this.editForm.reset({
        name: product.name,
        quantity: product.quantity,
        purchase_price: product.purchase_price,
        estimated_sale_price: product.estimated_sale_price,
        category_id: product.category_id,
      });
    }
    this.activeForm.set(form);
  }

  deleteProduct() {
    this.saving.set(true);
    this.productService.deleteProduct(this.product().id!).subscribe({
      next: () => {
        this.done('Producto eliminado correctamente');
        this.removed.emit(this.product().id!);
      },
      error: () => this.fail('Error al eliminar el producto'),
    });
  }

  editProduct() {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    const changes = this.editForm.getRawValue() as Partial<Product>;
    changes.category_id = Number(changes.category_id);

    this.saving.set(true);
    this.productService.updateProduct(this.product().id!, changes).subscribe({
      next: () => {
        const category = this.categories.find((c) => c.id === changes.category_id);
        this.done('Producto actualizado correctamente');
        this.updated.emit({ ...this.product(), ...changes, category });
      },
      error: () => this.fail('Error al actualizar el producto'),
    });
  }

  registerSale() {
    if (this.saleForm.invalid) {
      this.saleForm.markAllAsTouched();
      return;
    }
    const product = this.product();
    const sale = { ...this.saleForm.getRawValue(), product_id: product.id } as unknown as Sale;

    this.saving.set(true);
    this.saleService.makeSale(sale).subscribe({
      next: () => {
        this.done('Venta registrada correctamente');
        const quantity = product.quantity - sale.quantity;
        if (quantity > 0) {
          this.updated.emit({ ...product, quantity });
        } else {
          this.removed.emit(product.id!);
        }
      },
      error: () => this.fail('Error al registrar la venta'),
    });
  }

  private done(message: string) {
    this.saving.set(false);
    this.activeForm.set(null);
    this.notificationService.success(message);
  }

  private fail(message: string) {
    this.saving.set(false);
    this.notificationService.error(message);
  }
}
