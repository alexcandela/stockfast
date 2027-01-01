import { inject, Injectable } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, forkJoin, map, Observable, shareReplay, throwError } from 'rxjs';
import { Product } from '../interfaces/product';
import { Venta } from '../interfaces/venta';
import { ProductService } from './product-service';
import { SaleService } from './sale-service';

export interface StatsData {
  sales: Venta[];
  stock: Product[];
}

/** Pages that share the data. */
const PAGES = ['/estadisticas', '/simulador'];

/** How long the statistics pages reuse the data before asking the API again. */
const FRESH_MS = 60_000;

/**
 * Sales and stock for the statistics pages and the Pro tools. Moving between their tabs reuses the same
 * request instead of downloading everything again; leaving them drops it, so a sale
 * made meanwhile always shows.
 */
@Injectable({ providedIn: 'root' })
export class StatsDataService {
  private readonly saleService = inject(SaleService);
  private readonly productService = inject(ProductService);
  private cache: { at: number; data$: Observable<StatsData> } | null = null;

  constructor() {
    inject(Router).events.subscribe((event) => {
      if (event instanceof NavigationEnd && !PAGES.some((page) => event.urlAfterRedirects.startsWith(page))) {
        this.cache = null;
      }
    });
  }

  load(): Observable<StatsData> {
    if (!this.cache || Date.now() - this.cache.at > FRESH_MS) {
      const data$ = forkJoin({
        sales: this.saleService.getSales().pipe(map((response) => response.data)),
        stock: this.productService.getProducts().pipe(map((response) => response.products)),
      }).pipe(
        catchError((error) => {
          this.cache = null;
          return throwError(() => error);
        }),
        shareReplay(1),
      );
      this.cache = { at: Date.now(), data$ };
    }
    return this.cache.data$;
  }
}
