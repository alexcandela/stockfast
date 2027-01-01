import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { saleOf } from '../../../testing/sales';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { SimWhatIf } from './sim-what-if';

describe('SimWhatIf', () => {
  let fixture: ComponentFixture<SimWhatIf>;
  let component: SimWhatIf;
  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');

  const load = async (data: unknown[]) => {
    await TestBed.configureTestingModule({ imports: [SimWhatIf], providers: TEST_PROVIDERS }).compileComponents();
    fixture = TestBed.createComponent(SimWhatIf);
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

  it('shows what a higher price would leave and the sales you could lose', async () => {
    await load([saleOf('Zapatilla', 40, 11, 20)]);
    component.ideas[0].apply();
    fixture.detectChanges();
    expect(text()).toContain('+80,00 €');
    expect(text()).toContain('8 de 40 ventas');
  });

  it('drops a product from its checkbox', async () => {
    await load([saleOf('Zapatilla', 40, 11, 20), saleOf('Camiseta', 10, 8, 10)]);
    fixture.nativeElement.querySelectorAll('.product input')[1].click();
    fixture.detectChanges();
    expect(component.diff()).toBe(-10);
    expect(text()).toContain('90,00 €');
  });
});
