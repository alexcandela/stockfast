import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { saleOf } from '../../../testing/sales';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { SimSnowball } from './sim-snowball';

describe('SimSnowball', () => {
  let fixture: ComponentFixture<SimSnowball>;
  let component: SimSnowball;
  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');

  const load = async (data: unknown[]) => {
    await TestBed.configureTestingModule({ imports: [SimSnowball], providers: TEST_PROVIDERS }).compileComponents();
    fixture = TestBed.createComponent(SimSnowball);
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

  it('draws a column per month and warns when sales are the limit', async () => {
    await load([saleOf('Gorra', 5, 9, 15)]);
    expect(fixture.nativeElement.querySelectorAll('.bar').length).toBe(13);
    expect(component.cappedFrom()).not.toBeNull();
    expect(text()).toContain('te frena el número de ventas');
    component.setMonths(24);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.bar').length).toBe(25);
  });
});
