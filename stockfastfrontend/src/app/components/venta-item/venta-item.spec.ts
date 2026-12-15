import { ComponentFixture, TestBed } from '@angular/core/testing';

import { VentaItem } from './venta-item';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('VentaItem', () => {
  let component: VentaItem;
  let fixture: ComponentFixture<VentaItem>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VentaItem],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(VentaItem);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('venta', {
      id: 1, product: { name: 'Camiseta', category_id: 2 }, sale_date: '2026-12-01', sale_price: 30, quantity: 2,
      purchase_price: 10, shipping_cost: 2, total_purchase_price: 20, total_shipping_cost: 4, benefit: 36, benefitPercent: 60,
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
