import { TestBed } from '@angular/core/testing';

import { SettingsService } from './settings-service';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('SettingsService', () => {
  let service: SettingsService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: TEST_PROVIDERS });
    service = TestBed.inject(SettingsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
