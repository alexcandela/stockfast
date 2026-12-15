import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NotificationCard } from './notification-card';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('NotificationCard', () => {
  let component: NotificationCard;
  let fixture: ComponentFixture<NotificationCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationCard],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(NotificationCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('type', 'success');
    fixture.componentRef.setInput('label', 'Guardado');
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
