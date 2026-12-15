import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { BuscadorComponent } from '../../components/buscador-component/buscador-component';
import { ProductlistComponent } from '../../components/productlist-component/productlist-component';
import { SortTh } from '../../components/sort-th/sort-th';
import { CATEGORIES } from '../../core/constants/categories';
import { PLACEHOLDER_PRODUCT } from '../../core/constants/placeholders';
import { Product } from '../../core/interfaces/product';
import { Stock } from '../../core/interfaces/stock';
import { EurPipe, PctPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { ProductService } from '../../core/services/product-service';
import { StockService } from '../../core/services/stock-service';
import { normalize, Sort, sortRows } from '../../core/utils/table';

@Component({
  selector: 'app-stock-component',
  imports: [BuscadorComponent, ProductlistComponent, SortTh, RouterLink, EurPipe, PctPipe],
  templateUrl: './stock-component.html',
})
export class StockComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly stockService = inject(StockService);
  private readonly notificationService = inject(NotificationService);

  readonly categories = CATEGORIES;
  readonly loading = signal(true);
  /** Only the first load: later the totals refresh in place. */
  readonly loadingTotals = signal(true);
  readonly placeholders: Product[] = Array(15).fill(PLACEHOLDER_PRODUCT);
  readonly products = signal<Product[]>([]);
  readonly stock = signal<Stock | null>(null);

  readonly search = signal('');
  readonly category = signal('');
  readonly sort = signal<Sort | null>(null);

  readonly units = computed(() => this.products().reduce((sum, p) => sum + Number(p.quantity), 0));

  readonly rows = computed(() => {
    const term = normalize(this.search());
    const category = Number(this.category());

    const filtered = this.products().filter((product) => {
      if (category && Number(product.category_id) !== category) return false;
      // "#12" searches by lot number
      return term.startsWith('#')
        ? `${product.purchase?.id}`.includes(term.slice(1).trim())
        : normalize(product.name).includes(term);
    });
    return sortRows(filtered, this.sort(), this.sortValue);
  });

  ngOnInit() {
    this.loadTotals();
    this.productService.getProducts().subscribe({
      next: (response) => {
        this.products.set(response.products);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener productos');
      },
    });
  }

  removeProduct(productId: number) {
    this.products.update((list) => list.filter((p) => p.id !== productId));
    this.loadTotals();
    this.refreshShipping();
  }

  updateProduct(product: Product) {
    this.products.update((list) => list.map((p) => (p.id === product.id ? product : p)));
    this.loadTotals();
    this.refreshShipping();
  }

  /** A new quantity changes the shipping share of the whole lot. The rows keep their place. */
  private refreshShipping() {
    this.productService.getProducts().subscribe(({ products }) => {
      const shipping = new Map(products.map((p) => [p.id, p.shipping_cost_per_unit]));
      this.products.update((list) =>
        list.map((p) => ({ ...p, shipping_cost_per_unit: shipping.get(p.id) ?? p.shipping_cost_per_unit })),
      );
    });
  }

  private loadTotals() {
    this.stockService.getStockData().pipe(finalize(() => this.loadingTotals.set(false))).subscribe({
      next: (res) => this.stock.set(res.data),
      error: () => this.notificationService.error('Error al obtener los datos de stock'),
    });
  }

  private sortValue(product: Product, key: string) {
    switch (key) {
      case 'name':
        return product.name;
      case 'category':
        return product.category?.name;
      case 'size':
        return product.size;
      case 'date':
        return `${product.purchase?.purchase_date}`;
      case 'lot':
        return product.purchase?.id;
      default:
        // quantity and prices: decimals arrive as text from the API
        return Number(product[key as keyof Product]);
    }
  }
}
