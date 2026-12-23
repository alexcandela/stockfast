import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ProductloteComponent } from '../../components/productlote-component/productlote-component';
import { CATEGORIES } from '../../core/constants/categories';
import { Product } from '../../core/interfaces/product';
import { Purchase } from '../../core/interfaces/purchase';
import { EurPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { PurchaseService } from '../../core/services/purchase-service';
import { today } from '../../core/utils/table';
import { CustomValidators } from '../../core/validators/custom-validators';

@Component({
  selector: 'app-addlote-component',
  imports: [ReactiveFormsModule, RouterLink, ProductloteComponent, EurPipe],
  templateUrl: './addlote-component.html',
  styleUrl: './addlote-component.scss',
})
export class AddloteComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly purchaseService = inject(PurchaseService);
  private readonly notificationService = inject(NotificationService);

  readonly categories = CATEGORIES;
  readonly sizeGroups = [
    { label: 'Calzado', sizes: ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45'] },
    { label: 'Ropa', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] },
  ];

  readonly products = signal<Product[]>([]);
  readonly saving = signal(false);

  readonly productForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    quantity: [null as number | null, [Validators.required, Validators.min(1)]],
    size: [null as string | null],
    purchase_price: [null as number | null, [Validators.required, Validators.min(0)]],
    estimated_sale_price: [null as number | null, [Validators.required, Validators.min(0)]],
    category_id: [null as number | null, [Validators.required]],
  });

  readonly purchaseForm = this.fb.group({
    supplier_name: [''],
    shipping_agency: [''],
    shipping_cost: [null as number | null, [Validators.required, Validators.min(0)]],
    purchase_date: [today(), [Validators.required, CustomValidators.fechaAnteriorValidator()]],
  });

  private readonly shippingCost = toSignal(this.purchaseForm.controls.shipping_cost.valueChanges);

  /** Live totals; the shipping split matches the one the API stores (2 decimals per unit). */
  readonly summary = computed(() => {
    const products = this.products();
    const units = products.reduce((sum, p) => sum + p.quantity, 0);
    const cost = products.reduce((sum, p) => sum + p.quantity * p.purchase_price, 0);
    const shipping = this.shippingCost() ?? 0;
    return {
      units,
      cost,
      shippingPerUnit: units ? shipping / units : null,
      total: cost + shipping,
    };
  });

  constructor() {
    // A lot worked out in the calculator comes filled in (browser only: no history on the server)
    const lot = (typeof history !== 'undefined' ? history.state?.lot : null) as Purchase | null;
    if (lot?.products?.length) {
      this.products.set(lot.products);
      this.purchaseForm.patchValue({ shipping_cost: lot.shipping_cost });
    }
  }

  toggleSize(size: string) {
    const control = this.productForm.controls.size;
    control.setValue(control.value === size ? null : size);
  }

  addProduct() {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }
    const product = this.productForm.getRawValue() as unknown as Product;
    this.products.update((list) => [...list, product]);
    this.productForm.reset();
  }

  removeProduct(index: number) {
    this.products.update((list) => list.filter((_, i) => i !== index));
  }

  saveLot() {
    if (!this.products().length) {
      this.productForm.markAllAsTouched();
      this.notificationService.warning('Añade al menos un producto al lote');
      return;
    }
    if (this.purchaseForm.invalid) {
      this.purchaseForm.markAllAsTouched();
      this.notificationService.warning('Revisa los datos del lote');
      return;
    }

    const purchase = { ...this.purchaseForm.getRawValue(), products: this.products() } as Purchase;
    this.saving.set(true);
    this.purchaseService.crearLote(purchase).subscribe({
      next: () => {
        this.notificationService.success('Lote creado correctamente');
        this.router.navigate(['/stock']);
      },
      error: () => {
        this.saving.set(false);
        this.notificationService.error('Error al crear el lote');
      },
    });
  }
}
