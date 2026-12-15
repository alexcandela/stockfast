import { TestBed } from '@angular/core/testing';

import { StockService } from './stock-service';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('StockService', () => {
  let service: StockService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
    service = TestBed.inject(StockService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
