import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { saleOf } from '../../../testing/sales';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { SimBudget } from './sim-budget';

describe('SimBudget', () => {
  let fixture: ComponentFixture<SimBudget>;
  let component: SimBudget;
  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');

  const load = async (data: unknown[]) => {
    await TestBed.configureTestingModule({ imports: [SimBudget], providers: TEST_PROVIDERS }).compileComponents();
    fixture = TestBed.createComponent(SimBudget);
    component = fixture.componentInstance;
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((request) => request.url.endsWith('/getsales')).flush({ success: true, data });
    http.expectOne((request) => request.url.endsWith('/get-products')).flush({ success: true, products: [] });
    await fixture.whenStable();
    fixture.detectChanges();
  };

  it('explains itself without sales', async () => {
    await load([]);
    expect(text()).toContain('Aún no hay ventas');
  });

  it('compares cheap and dear products and follows the budget', async () => {
    const many = (name: string, cost: number, price: number) => Array.from({ length: 4 }, () => saleOf(name, 1, cost, price));
    await load([...many('Barato', 9, 16), ...many('Caro', 49, 80)]);
    expect(fixture.nativeElement.querySelectorAll('.option').length).toBe(2);
    expect(component.winner()?.units).toBe(20);
    component.budget.set(30);
    fixture.detectChanges();
    expect(text()).toContain('No te llega para ninguno');
  });
});
