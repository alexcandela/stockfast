import { Injectable, ApplicationRef, createComponent, EnvironmentInjector, ComponentRef, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { NotificationCard } from '../../components/notification-card/notification-card';

export interface NotificationConfig {
  type: 'success' | 'info' | 'error' | 'warning';
  label: string;
  duration?: number;
}

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private notifications: ComponentRef<NotificationCard>[] = [];
  private container: HTMLElement | null = null;
  private isBrowser: boolean;

  constructor(
    private appRef: ApplicationRef,
    private injector: EnvironmentInjector,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    this.isBrowser = isPlatformBrowser(this.platformId);
    if (this.isBrowser) {
      this.createContainer();
    }
  }

  private createContainer() {
    if (!this.isBrowser) return;
    if (!this.container) {
      this.container = document.createElement('div');
      this.container.id = 'notification-container';
      // Stacks the notifications in the bottom right corner
      this.container.style.cssText =
        'position:fixed;right:1rem;bottom:1rem;z-index:10000;display:grid;gap:.5rem;justify-items:end';
      document.body.appendChild(this.container);
    }
  }

  show(config: NotificationConfig) {
    if (!this.isBrowser) return null; // No hacer nada en servidor
    
    const duration = config.duration || 3000;

    const componentRef = createComponent(NotificationCard, {
      environmentInjector: this.injector
    });

    componentRef.setInput('type', config.type);
    componentRef.setInput('label', config.label);

    this.appRef.attachView(componentRef.hostView);

    const domElem = (componentRef.hostView as any).rootNodes[0] as HTMLElement;

    this.createContainer();
    this.container!.appendChild(domElem);

    this.notifications.push(componentRef);

    setTimeout(() => {
      this.remove(componentRef);
    }, duration);

    return componentRef;
  }

  private remove(componentRef: ComponentRef<NotificationCard>) {
    if (!this.isBrowser) return;

    const index = this.notifications.indexOf(componentRef);
    if (index > -1) {
      this.notifications.splice(index, 1);
    }

    this.appRef.detachView(componentRef.hostView);
    componentRef.destroy();
  }

  success(label: string, duration?: number) {
    return this.show({ type: 'success', label, duration });
  }

  error(label: string, duration?: number) {
    return this.show({ type: 'error', label, duration });
  }

  info(label: string, duration?: number) {
    return this.show({ type: 'info', label, duration });
  }

  warning(label: string, duration?: number) {
    return this.show({ type: 'warning', label, duration });
  }
}
