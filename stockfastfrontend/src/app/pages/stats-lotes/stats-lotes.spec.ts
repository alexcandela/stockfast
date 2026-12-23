import { TestBed } from '@angular/core/testing';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { StatsLotes } from './stats-lotes';

describe('StatsLotes', () => {
  it('should create', async () => {
    await TestBed.configureTestingModule({ imports: [StatsLotes], providers: TEST_PROVIDERS }).compileComponents();
    const fixture = TestBed.createComponent(StatsLotes);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});
