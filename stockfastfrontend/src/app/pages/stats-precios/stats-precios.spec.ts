import { TestBed } from '@angular/core/testing';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { StatsPrecios } from './stats-precios';

describe('StatsPrecios', () => {
  it('should create', async () => {
    await TestBed.configureTestingModule({ imports: [StatsPrecios], providers: TEST_PROVIDERS }).compileComponents();
    const fixture = TestBed.createComponent(StatsPrecios);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});
