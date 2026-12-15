import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProductlistComponent } from './productlist-component';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('ProductlistComponent', () => {
  let component: ProductlistComponent;
  let fixture: ComponentFixture<ProductlistComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProductlistComponent],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProductlistComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('product', {
      id: 1, name: 'Camiseta', quantity: 4, purchase_price: 10, shipping_cost_per_unit: 2, estimated_sale_price: 25, category_id: 2,
    });
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
