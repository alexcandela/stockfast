import { TestBed } from '@angular/core/testing';

import { SaleService } from './sale-service';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('SaleService', () => {
  let service: SaleService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
    service = TestBed.inject(SaleService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
