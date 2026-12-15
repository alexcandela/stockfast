import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BuscadorComponent } from '../../components/buscador-component/buscador-component';
import { SortTh } from '../../components/sort-th/sort-th';
import { VentaItem } from '../../components/venta-item/venta-item';
import { CATEGORIES } from '../../core/constants/categories';
import { PLACEHOLDER_SALE } from '../../core/constants/placeholders';
import { Venta } from '../../core/interfaces/venta';
import { EurPipe, PctPipe } from '../../core/pipes/format-pipes';
import { NotificationService } from '../../core/services/notification-service';
import { SaleService } from '../../core/services/sale-service';
import { normalize, Sort, sortRows } from '../../core/utils/table';

@Component({
  selector: 'app-ventas-component',
  imports: [VentaItem, BuscadorComponent, SortTh, RouterLink, EurPipe, PctPipe],
  templateUrl: './ventas-component.html',
})
export class VentasComponent implements OnInit {
  private readonly saleService = inject(SaleService);
  private readonly notificationService = inject(NotificationService);

  readonly categories = CATEGORIES;
  readonly loading = signal(true);
  readonly placeholders: Venta[] = Array(15).fill(PLACEHOLDER_SALE);
  readonly ventas = signal<Venta[]>([]);

  readonly search = signal('');
  readonly category = signal('');
  readonly sort = signal<Sort | null>(null);

  readonly rows = computed(() => {
    const term = normalize(this.search());
    const category = Number(this.category());
    const filtered = this.ventas().filter(
      ({ product }) =>
        (!category || Number(product.category_id) === category) &&
        normalize(product.name).includes(term),
    );
    return sortRows(filtered, this.sort(), this.sortValue);
  });

  readonly metrics = computed(() => {
    const ventas = this.ventas();
    const sum = (value: (v: Venta) => number) => ventas.reduce((total, v) => total + value(v), 0);

    const beneficioNeto = sum((v) => v.benefit);
    const inversion = sum((v) => v.total_purchase_price + v.total_shipping_cost);
    return {
      totalVentas: sum((v) => v.quantity),
      ingresosTotales: sum((v) => v.sale_price * v.quantity),
      beneficioNeto,
      roi: inversion > 0 ? (beneficioNeto / inversion) * 100 : 0,
    };
  });

  ngOnInit(): void {
    this.saleService.getSales().subscribe({
      next: (response) => {
        this.ventas.set(response.data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notificationService.error('Error al obtener ventas');
      },
    });
  }

  updateVenta(venta: Venta) {
    const { product } = venta;
    // The other sales of the same product share its name
    this.ventas.update((list) =>
      list.map((v) => {
        if (v.id === venta.id) return venta;
        return v.product.id === product.id ? { ...v, product } : v;
      }),
    );
  }

  removeVenta(id: number) {
    this.ventas.update((list) => list.filter((v) => v.id !== id));
  }

  private sortValue(venta: Venta, key: string) {
    switch (key) {
      case 'name':
        return venta.product.name;
      case 'size':
        return venta.product.size;
      case 'date':
        return `${venta.sale_date}`;
      default:
        return Number(venta[key as keyof Venta]);
    }
  }
}
