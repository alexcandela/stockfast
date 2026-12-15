import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddloteComponent } from './addlote-component';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('AddloteComponent', () => {
  let component: AddloteComponent;
  let fixture: ComponentFixture<AddloteComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddloteComponent],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddloteComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
