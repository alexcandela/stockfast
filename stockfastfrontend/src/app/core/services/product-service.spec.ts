import { TestBed } from '@angular/core/testing';

import { ProductService } from './product-service';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('ProductService', () => {
  let service: ProductService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
    service = TestBed.inject(ProductService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
