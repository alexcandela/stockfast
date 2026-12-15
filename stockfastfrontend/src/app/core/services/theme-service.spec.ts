import { TestBed } from '@angular/core/testing';
import { TEST_PROVIDERS } from '../../../testing/providers';
import { ThemeService } from './theme-service';

describe('ThemeService', () => {
  const reset = () => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('stockfast_theme');
  };

  beforeEach(() => {
    reset();
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
  });
  afterEach(reset);

  it('is dark by default', () => {
    expect(TestBed.inject(ThemeService).theme()).toBe('dark');
  });

  it('applies and remembers the chosen theme', () => {
    const service = TestBed.inject(ThemeService);
    const dark = service.token('--bg');
    service.toggle();
    expect(service.theme()).toBe('light');
    expect(localStorage.getItem('stockfast_theme')).toBe('light');
    expect(service.token('--bg')).not.toBe(dark);
  });
});
