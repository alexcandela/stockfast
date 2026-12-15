import { TestBed } from '@angular/core/testing';
import { TEST_PROVIDERS } from '../testing/providers';
import { App } from './app';

describe('App', () => {
  it('should create the app', async () => {
    await TestBed.configureTestingModule({ imports: [App], providers: TEST_PROVIDERS }).compileComponents();
    expect(TestBed.createComponent(App).componentInstance).toBeTruthy();
  });
});
