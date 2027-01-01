import { Component, computed, inject, signal } from '@angular/core';
import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterOutlet, RouterLinkActive } from '@angular/router';
import { UserComponent } from '../../components/user-component/user-component';
import { Authservice } from '../../core/services/authservice';
import { ThemeService } from '../../core/services/theme-service';

const SIDEBAR_KEY = 'stockfast_sidebar';

interface MenuItem {
  path: string;
  label: string;
  icon: string;
  /** Pro tools: 'PRO' when it works, 'Pronto' while it is not finished. */
  tag?: 'PRO' | 'Pronto';
}

@Component({
  selector: 'app-dashboard-layout',
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, UserComponent],
  templateUrl: './dashboard-layout.html',
  styleUrl: './dashboard-layout.scss',
})
export class DashboardLayout {
  private readonly root = inject(DOCUMENT).documentElement;

  /** Only icons (desktop). Read from the attribute that index.html sets before the first paint. */
  readonly collapsed = signal(this.root.getAttribute('data-sidebar') === 'collapsed');

  /** Only used below the desktop breakpoint, where the menu is a drawer. */
  readonly menuOpen = signal(false);
  readonly themeService = inject(ThemeService);
  readonly isPro = inject(Authservice).getUserPlan()?.toLowerCase() === 'pro';

  readonly mainMenu: MenuItem[] = [
    { path: '/general', label: 'General', icon: 'home' },
    { path: '/stock', label: 'Stock', icon: 'stock' },
    { path: '/addlote', label: 'Añadir lote', icon: 'add' },
    { path: '/ventas', label: 'Ventas', icon: 'sales' },
  ];

  readonly proMenu: MenuItem[] = [
    { path: '/seo', label: 'SEO', icon: 'seo', tag: 'Pronto' },
    { path: '/estadisticas', label: 'Estadísticas', icon: 'analytics', tag: 'PRO' },
    { path: '/calculadora', label: 'Calculadora', icon: 'money', tag: 'PRO' },
    { path: '/automatizacion', label: 'Automatización', icon: 'bot', tag: 'Pronto' },
    { path: '/integraciones', label: 'Integraciones', icon: 'integrations', tag: 'Pronto' },
    { path: '/api', label: 'Acceso API', icon: 'api', tag: 'Pronto' },
    { path: '/soporte', label: 'Soporte', icon: 'support', tag: 'Pronto' },
  ];

  readonly settings: MenuItem = { path: '/ajustes', label: 'Ajustes', icon: 'settings' };

  readonly themeLabel = computed(() => (this.themeService.theme() === 'dark' ? 'Modo claro' : 'Modo oscuro'));

  toggleSidebar() {
    const state = this.collapsed() ? 'open' : 'collapsed';
    this.root.setAttribute('data-sidebar', state);
    localStorage.setItem(SIDEBAR_KEY, state);
    this.collapsed.set(state === 'collapsed');
  }

  iconUrl(icon: string) {
    return `url(/assets/icons/${icon}.svg)`;
  }
}
