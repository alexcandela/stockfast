import { Routes } from '@angular/router';
import { DashboardLayout } from './layouts/dashboard-layout/dashboard-layout';
import { AuthLayout } from './layouts/auth-layout/auth-layout';

import { authGuard } from './core/guards/auth-guard';
import { proGuard } from './core/guards/pro-guard';

// Pages are lazy-loaded: each one ships in its own chunk instead of the initial bundle.

/** Pro tools of the menu that are still not ready: all show the same page. */
const pendingTools: Routes = Object.entries({
  integraciones: 'Integraciones',
  api: 'Acceso API',
  soporte: 'Soporte',
}).map(([path, title]) => ({
  path,
  data: { title },
  loadComponent: () => import('./pages/seo-component/seo-component').then((m) => m.SeoComponent),
}));

export const routes: Routes = [
  // Layout para autenticación
  {
    path: '',
    component: AuthLayout,
    children: [
      {
        path: 'login',
        loadComponent: () =>
          import('./pages/login-component/login-component').then((m) => m.LoginComponent),
      },
      {
        path: 'register',
        loadComponent: () =>
          import('./pages/register-component/register-component').then((m) => m.RegisterComponent),
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' },
    ],
  },

  {
    path: 'stockfastpro',
    loadComponent: () =>
      import('./layouts/stockfastpropage/stockfastpropage').then((m) => m.Stockfastpropage),
  },

  // Layout del dashboard
  {
    path: '',
    component: DashboardLayout,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'general', pathMatch: 'full' }, // <-- ruta raíz
      {
        path: 'general',
        loadComponent: () =>
          import('./pages/general-component/general-component').then((m) => m.GeneralComponent),
      },
      {
        path: 'stock',
        loadComponent: () =>
          import('./pages/stock-component/stock-component').then((m) => m.StockComponent),
      },
      {
        path: 'addlote',
        loadComponent: () =>
          import('./pages/addlote-component/addlote-component').then((m) => m.AddloteComponent),
      },
      {
        path: 'ventas',
        loadComponent: () =>
          import('./pages/ventas-component/ventas-component').then((m) => m.VentasComponent),
      },
      ...pendingTools,
      ...Object.entries({
        lotes: () => import('./pages/stats-lotes/stats-lotes').then((m) => m.StatsLotes),
        productos: () => import('./pages/stats-productos/stats-productos').then((m) => m.StatsProductos),
        precios: () => import('./pages/stats-precios/stats-precios').then((m) => m.StatsPrecios),
        'tu-ano': () => import('./pages/stats-year/stats-year').then((m) => m.StatsYear),
      }).map(([path, loadComponent]) => ({ path: `estadisticas/${path}`, canActivate: [proGuard], loadComponent })),
      ...Object.entries({
        simulador: () => import('./pages/sim-what-if/sim-what-if').then((m) => m.SimWhatIf),
        'simulador/presupuesto': () => import('./pages/sim-budget/sim-budget').then((m) => m.SimBudget),
        'simulador/bola-de-nieve': () => import('./pages/sim-snowball/sim-snowball').then((m) => m.SimSnowball),
        'lista-de-caza': () => import('./pages/hunt-list/hunt-list').then((m) => m.HuntList),
      }).map(([path, loadComponent]) => ({ path, canActivate: [proGuard], loadComponent })),
      // Menu entries these two tools took the place of
      { path: 'seo', redirectTo: 'simulador' },
      { path: 'automatizacion', redirectTo: 'lista-de-caza' },
      {
        path: 'estadisticas',
        canActivate: [proGuard],
        loadComponent: () =>
          import('./pages/estadisticas-component/estadisticas-component').then(
            (m) => m.EstadisticasComponent
          ),
      },
      {
        path: 'calculadora',
        canActivate: [proGuard],
        loadComponent: () =>
          import('./pages/calculadora-component/calculadora-component').then(
            (m) => m.CalculadoraComponent
          ),
      },
      {
        path: 'ajustes',
        loadComponent: () =>
          import('./pages/ajustes-component/ajustes-component').then((m) => m.AjustesComponent),
      },
    ],
  },

  // Fallback
  {
    path: '**',
    loadComponent: () =>
      import('./layouts/notfoundpage/notfoundpage').then((m) => m.NotFoundPage),
  },
];
