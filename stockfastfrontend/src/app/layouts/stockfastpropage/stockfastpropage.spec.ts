import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Stockfastpropage } from './stockfastpropage';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('Stockfastpropage', () => {
  let component: Stockfastpropage;
  let fixture: ComponentFixture<Stockfastpropage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Stockfastpropage],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(Stockfastpropage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('works out the prices of the yearly plan', () => {
    const text = Object.values(component.prices).map((price) => price.replace('\u00a0', ' '));
    expect(text).toEqual(['6,99 €', '83,88 €', '69,90 €', '5,83 €', '13,98 €']);
  });

  it('puts the yearly plan first and, without a session, offers the demo', () => {
    const plans = fixture.nativeElement.querySelectorAll('.plan h2');
    expect(plans[0].textContent).toContain('Pro anual');
    expect(fixture.nativeElement.querySelector('.cta').getAttribute('href')).toBe('/login?demo=1');
  });
});
