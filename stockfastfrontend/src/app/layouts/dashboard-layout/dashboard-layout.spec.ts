import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DashboardLayout } from './dashboard-layout';
import { TEST_PROVIDERS } from '../../../testing/providers';

describe('DashboardLayout', () => {
  let component: DashboardLayout;
  let fixture: ComponentFixture<DashboardLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardLayout],
      providers: TEST_PROVIDERS,
    })
    .compileComponents();

    fixture = TestBed.createComponent(DashboardLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('remembers the narrow sidebar', () => {
    component.toggleSidebar();
    expect(document.documentElement.dataset['sidebar']).toBe('collapsed');
    expect(localStorage.getItem('stockfast_sidebar')).toBe('collapsed');

    component.toggleSidebar();
    expect(component.collapsed()).toBeFalse();
    expect(localStorage.getItem('stockfast_sidebar')).toBe('open');
  });
});
