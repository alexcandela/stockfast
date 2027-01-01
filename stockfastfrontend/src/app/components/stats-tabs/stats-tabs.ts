import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

export interface Tab {
  path: string;
  label: string;
  icon: string;
}

const STATS_TABS: Tab[] = [
  { path: '/estadisticas', label: 'Resumen', icon: 'analytics' },
  { path: '/estadisticas/lotes', label: 'Lotes', icon: 'layers' },
  { path: '/estadisticas/productos', label: 'Productos', icon: 'product' },
  { path: '/estadisticas/precios', label: 'Precios y fechas', icon: 'calendar' },
  { path: '/estadisticas/tu-ano', label: 'Tu año', icon: 'trophy' },
];

export const SIMULATOR_TABS: Tab[] = [
  { path: '/simulador', label: '¿Y si…?', icon: 'filters' },
  { path: '/simulador/presupuesto', label: 'Pocos caros o muchos baratos', icon: 'layers' },
  { path: '/simulador/bola-de-nieve', label: 'Bola de nieve', icon: 'profit' },
];

/** Tabs of a group of pages: the statistics ones unless told otherwise. */
@Component({
  selector: 'app-stats-tabs',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav class="tabs" [attr.aria-label]="label()">
      @for (tab of tabs(); track tab.path) {
        <a class="tab" [routerLink]="tab.path" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }"
          ariaCurrentWhenActive="page">
          <span class="ico" [style.--ico]="'url(/assets/icons/' + tab.icon + '.svg)'"></span>
          {{ tab.label }}
        </a>
      }
    </nav>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }

    .tabs {
      display: flex;
      gap: var(--sp-1);
      padding: var(--sp-1);
      overflow-x: auto;
      border: 1px solid;
      border-color: var(--edge);
      border-radius: var(--radius-lg);
      background: var(--glass);
      box-shadow: var(--glass-edge);
      backdrop-filter: var(--glass-blur);
      scrollbar-width: none;
    }

    .tab {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: var(--sp-2);
      height: calc(var(--control-h) - 2 * var(--sp-1));
      padding: 0 var(--sp-4);
      border-radius: var(--radius);
      color: var(--text-2);
      font-size: var(--fs-sm);
      font-weight: 600;
      white-space: nowrap;
      transition: background var(--transition), color var(--transition);

      .ico {
        width: 1rem;
        height: 1rem;
      }

      &:hover {
        background: var(--surface-2);
        color: var(--text);
      }

      &.active {
        background: var(--accent-grad);
        color: var(--on-accent);
      }
    }
  `,
})
export class StatsTabsComponent {
  readonly tabs = input(STATS_TABS);
  readonly label = input('Estadísticas');
}
