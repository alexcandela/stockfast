import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SeoComponent } from './seo-component';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('SeoComponent', () => {
  let component: SeoComponent;
  let fixture: ComponentFixture<SeoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SeoComponent],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(SeoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
