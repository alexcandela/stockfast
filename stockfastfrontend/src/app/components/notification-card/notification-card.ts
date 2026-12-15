import { Component, computed, input } from '@angular/core';

const ICONS: Record<string, string> = {
  info: 'info2',
  error: 'error',
  success: 'success',
  warning: 'warning',
};

@Component({
  selector: 'app-notification-card',
  templateUrl: './notification-card.html',
  styleUrl: './notification-card.scss',
  host: { role: 'status', '[class]': 'type()' },
})
export class NotificationCard {
  readonly type = input.required<string>();
  readonly label = input.required<string>();
  readonly icon = computed(() => `url(/assets/icons/${ICONS[this.type()] ?? 'info2'}.svg)`);
}
