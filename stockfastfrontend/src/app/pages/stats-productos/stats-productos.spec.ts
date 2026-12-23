import { TestBed } from '@angular/core/testing';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { StatsProductos } from './stats-productos';

describe('StatsProductos', () => {
  it('should create', async () => {
    await TestBed.configureTestingModule({ imports: [StatsProductos], providers: TEST_PROVIDERS }).compileComponents();
    const fixture = TestBed.createComponent(StatsProductos);
    fixture.detectChanges();
    expect(fixture.componentInstance).toBeTruthy();
  });
});
