import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SalesChartComponent } from './sales-chart-component';
import { ThemeService } from '../../../core/services/theme-service';
import { TEST_PROVIDERS } from '../../../../testing/providers';

describe('SalesChartComponent', () => {
  let component: SalesChartComponent;
  let fixture: ComponentFixture<SalesChartComponent>;

  beforeEach(async () => {
    localStorage.removeItem('stockfast_chart');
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
    expect(component.totalLabel()).toBe('en diciembre de 2026');
    expect(points()[30]).toEqual({ x: '31', y: 3 });
  });

  const count = (selector: string) => fixture.nativeElement.querySelectorAll(selector).length;
  const LINE = "path.apexcharts-area[fill='none']";
  const COLUMN = 'path.apexcharts-bar-area';
  const until = async (ready: () => boolean) => {
    fixture.detectChanges();
    for (let i = 0; i < 60 && !ready(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
  };

  it('draws lines by default and columns on request', async () => {
    fixture.componentRef.setInput('data', [{ sale_date: '2026-12-01', quantity: 2 }]);
    await until(() => count(LINE) === 1);
    expect(count(LINE)).toBe(1);

    component.setView('columns');
    await until(() => count(COLUMN) === 31);
    expect(count(COLUMN)).toBe(31);
    expect(count(LINE)).toBe(0);
    expect(localStorage.getItem('stockfast_chart')).toBe('columns');
  });

  it('rises from zero with new data or another view, not with the theme', async () => {
    const moving = (selector: string) =>
      [...fixture.nativeElement.querySelectorAll(selector)].filter((el: Element) => el.getAnimations().length).length;
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    fixture.componentRef.setInput('data', [{ sale_date: '2026-12-01', quantity: 2 }]);
    await until(() => count(LINE) === 1 && moving(LINE) === 1);
    expect(moving(LINE)).toBe(1);

    component.setView('columns');
    await until(() => count(COLUMN) === 31 && moving(COLUMN) > 0);
    expect(moving(COLUMN)).toBeGreaterThan(0);

    // Once it has finished, a redraw with the same data stays still
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const old = fixture.nativeElement.querySelector('.apexcharts-canvas');
    const theme = TestBed.inject(ThemeService);
    const before = theme.theme();
    theme.toggle();
    await until(() => count(COLUMN) === 31 && fixture.nativeElement.querySelector('.apexcharts-canvas') !== old);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fixture.nativeElement.querySelector('.apexcharts-canvas')).not.toBe(old);
    expect(moving(COLUMN)).toBe(0);
    if (theme.theme() !== before) theme.toggle();
  });

  it('does not let an old chart paint over the new one', async () => {
    fixture.nativeElement.style.cssText = 'display:flex;width:700px;height:400px';
    fixture.componentRef.setInput('data', [{ sale_date: '2026-12-01', quantity: 2 }]);
    fixture.componentRef.setInput('previous', [{ sale_date: '2026-11-01', quantity: 2 }]);
    await until(() => count(LINE) === 1);
    // The box changes size at the same time, which makes the old chart want to redraw
    fixture.nativeElement.style.height = '330px';
    component.compare.set(true);
    component.setView('columns');
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(count('.apexcharts-canvas')).toBe(1);
    expect(count(LINE)).toBe(0);
    expect(count(COLUMN)).toBe(62);
  });

  it('groups by month across years', () => {
    fixture.componentRef.setInput('filter', 'total');
    expect(component.totalLabel()).toBe('en todos los años');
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

  it('puts round numbers on the axis', () => {
    const axis = (...quantities: number[]) => {
      fixture.componentRef.setInput('data', quantities.map((quantity, i) => ({ sale_date: `2026-12-0${i + 1}`, quantity })));
      const { min, max, tickAmount } = component.options().yaxis;
      return [min, max, tickAmount];
    };
    expect(axis(1)).toEqual([0, 4, 4]);
    expect(axis(30)).toEqual([0, 40, 4]);
    expect(axis(2643)).toEqual([0, 3000, 3]);
    // A loss goes below zero, with zero still on a mark
    expect(axis(300, -120)).toEqual([-200, 400, 6]);
  });

  it('compares with the previous period', () => {
    component.compare.set(true);
    fixture.componentRef.setInput('data', [
      { sale_date: '2026-12-01', quantity: 2 },
      { sale_date: '2026-12-03', quantity: 3 },
    ]);
    // Nothing to compare with yet
    expect(component.comparing()).toBeFalse();
    expect(component.difference()).toBe('');

    fixture.componentRef.setInput('previous', [{ sale_date: '2026-11-02', quantity: 6 }]);
    const before = component.series()[1];
    expect(before.name).toBe('Noviembre');
    expect(before.data[1].y).toBe(6);
    // November has no day 31
    expect(before.data[30].y).toBeNull();
    expect(component.difference()).toBe('1 unidad menos que en noviembre');
  });

  it('compares an open period only up to today', () => {
    const now = new Date();
    const year = now.getFullYear();
    fixture.componentRef.setInput('filter', `${year}`);
    fixture.componentRef.setInput('data', [{ sale_date: `${year}-01-01`, quantity: 5 }]);
    fixture.componentRef.setInput('previous', [
      { sale_date: `${year - 1}-01-01`, quantity: 2 },
      { sale_date: `${year - 1}-12-01`, quantity: 50 },
    ]);
    const december = now.getMonth() === 11;
    expect(component.difference()).toBe(
      december ? `47 unidades menos que en ${year - 1}` : `3 unidades más que en ${year - 1} a estas alturas`,
    );
  });

  it('opens the clicked month only when it is allowed', () => {
    const opened: string[] = [];
    component.periodSelected.subscribe((month) => opened.push(month));
    fixture.componentRef.setInput('filter', '2025');
    fixture.componentRef.setInput('data', [{ sale_date: '2025-03-01', quantity: 2 }]);
    component.options().tooltip.custom({ dataPointIndex: 2 });
    component.openMonth(new MouseEvent('click'));
    expect(opened).toEqual([]);
    fixture.componentRef.setInput('drill', true);
    component.openMonth(new MouseEvent('click'));
    expect(opened).toEqual(['2025-03']);
  });

  it('ends the line today instead of drawing future days as zero', () => {
    const year = new Date().getFullYear();
    fixture.componentRef.setInput('filter', `${year + 1}-01`);
    expect(points()[0].y).toBeNull();
    fixture.componentRef.setInput('filter', `${year - 1}-01`);
    expect(points()[30].y).toBe(0);
  });
});
