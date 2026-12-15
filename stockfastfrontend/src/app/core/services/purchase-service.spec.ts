import { TestBed } from '@angular/core/testing';

import { PurchaseService } from './purchase-service';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('PurchaseService', () => {
  let service: PurchaseService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
    service = TestBed.inject(PurchaseService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
