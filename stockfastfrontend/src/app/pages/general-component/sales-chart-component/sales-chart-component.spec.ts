import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SalesChartComponent } from './sales-chart-component';
import { TEST_PROVIDERS } from '../../../../testing/providers';

describe('SalesChartComponent', () => {
  let component: SalesChartComponent;
  let fixture: ComponentFixture<SalesChartComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SalesChartComponent],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(SalesChartComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('data', []);
    fixture.componentRef.setInput('filter', '2026-12');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  const points = () => component.series()[0].data.map(({ x, y }: { x: string; y: number | null }) => ({ x, y }));

  it('shows what was sold each day, including the first and last day', () => {
    fixture.componentRef.setInput('data', [
      { sale_date: '2026-12-01', quantity: 2 },
      { sale_date: '2026-12-31', quantity: 3 },
    ]);
    expect(points().length).toBe(31);
    expect(points()[0]).toEqual({ x: '1', y: 2 });
    expect(points()[1]).toEqual({ x: '2', y: 0 });
    expect(component.total()).toBe(5);
    expect(component.totalLabel()).toBe('Total de diciembre de 2026');
    expect(points()[30]).toEqual({ x: '31', y: 3 });
  });

  it('draws the line with the theme colors', async () => {
    fixture.componentRef.setInput('data', [{ sale_date: '2026-12-01', quantity: 2 }]);
    fixture.detectChanges();
    const line = () => fixture.nativeElement.querySelector("path.apexcharts-area[fill='none']");
    for (let i = 0; i < 40 && !line(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
    expect(line()).not.toBeNull();
  });

  it('groups by month across years', () => {
    fixture.componentRef.setInput('filter', 'total');
    expect(component.totalLabel()).toBe('Total de todos los años');
    fixture.componentRef.setInput('data', [
      { sale_date: '2025-11-30', quantity: 1 },
      { sale_date: '2026-01-01', quantity: 4 },
      { sale_date: '2026-01-31', quantity: 1 },
    ]);
    expect(points()).toEqual([
      { x: 'Nov 25', y: 1 },
      { x: 'Dic 25', y: 0 },
      { x: 'Ene 26', y: 5 },
    ]);
  });

  it('ends the line today instead of drawing future days as zero', () => {
    const year = new Date().getFullYear();
    fixture.componentRef.setInput('filter', `${year + 1}-01`);
    expect(points()[0].y).toBeNull();
    fixture.componentRef.setInput('filter', `${year - 1}-01`);
    expect(points()[30].y).toBe(0);
  });
});
