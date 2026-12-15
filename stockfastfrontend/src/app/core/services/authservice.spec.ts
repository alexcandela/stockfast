import { TestBed } from '@angular/core/testing';

import { Authservice } from './authservice';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('Authservice', () => {
  let service: Authservice;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
    service = TestBed.inject(Authservice);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
