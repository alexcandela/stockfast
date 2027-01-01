import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { saleOf } from '../../../testing/sales';
import { StatsYear } from './stats-year';

describe('StatsYear', () => {
  let fixture: ComponentFixture<StatsYear>;
  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');

  const load = async (data: unknown[]) => {
    await TestBed.configureTestingModule({ imports: [StatsYear], providers: TEST_PROVIDERS }).compileComponents();
    fixture = TestBed.createComponent(StatsYear);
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

  it('draws the image and changes year', async () => {
    await load([saleOf('Gorra', 2, 5, 20, '2024-03-01'), saleOf('Bolso', 1, 10, 41, '2025-07-10')]);
    expect(text()).toContain('En 2025 vendiste 1 cosa');
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    const first = canvas.toDataURL();
    fixture.componentInstance.amounts.set(true);
    await fixture.whenStable();
    expect(canvas.toDataURL()).not.toBe(first);
    fixture.componentInstance.pick(2024);
    fixture.detectChanges();
    expect(text()).toContain('En 2024 vendiste 2 cosas');
    expect(text()).toContain('28,00 €');
  });
});
