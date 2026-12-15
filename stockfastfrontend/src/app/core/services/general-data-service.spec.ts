import { TestBed } from '@angular/core/testing';

import { GeneralDataService } from './general-data-service';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('GeneralDataService', () => {
  let service: GeneralDataService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
    service = TestBed.inject(GeneralDataService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
