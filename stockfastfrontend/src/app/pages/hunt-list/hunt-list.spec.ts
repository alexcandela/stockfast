import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { saleOf } from '../../../testing/sales';
import { HuntList } from './hunt-list';

describe('HuntList', () => {
  let fixture: ComponentFixture<HuntList>;
  let component: HuntList;
  const text = () => (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ');

  const open = async () => {
    fixture = TestBed.createComponent(HuntList);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    localStorage.removeItem('stockfast_hunt_');
    await TestBed.configureTestingModule({ imports: [HuntList], providers: TEST_PROVIDERS }).compileComponents();
    await open();
    const http = TestBed.inject(HttpTestingController);
    // Sold at 25 € of average, 10 € of profit: wants 5 € and pays 1 € of shipping
    const data = [saleOf('Gorra', 1, 14, 20), saleOf('Gorra', 1, 14, 30)];
    http.expectOne((request) => request.url.endsWith('/getsales')).flush({ success: true, data });
    http.expectOne((request) => request.url.endsWith('/get-products')).flush({ success: true, products: [] });
    fixture.detectChanges();
  });

  afterEach(() => localStorage.removeItem('stockfast_hunt_'));

  it('tells the most to pay and answers to what they ask', () => {
    expect(component.list()[0].max).toBe(19);
    const input = fixture.nativeElement.querySelector('.ask input') as HTMLInputElement;
    for (const [asked, answer] of [['19', 'Cómpralo'], ['22', 'Regatea'], ['26', 'Pierdes 2,00 €']]) {
      input.value = asked;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(text()).toContain(answer);
    }
  });

  it('keeps the models added by hand and the pinned ones', async () => {
    component.newName.set('Bolso');
    component.newPrice.set(40);
    component.add(new Event('submit'));
    component.togglePin('gorra');
    await open();
    expect(component.list().map((prey) => [prey.name, prey.pinned])).toEqual([['Gorra', true], ['Bolso', false]]);
    component.remove(component.list()[1]);
    expect(component.list().length).toBe(1);
  });

  it('does not add a model twice', () => {
    component.newName.set('gorra');
    component.newPrice.set(40);
    component.add(new Event('submit'));
    expect(component.manual()).toEqual([]);
  });
});
