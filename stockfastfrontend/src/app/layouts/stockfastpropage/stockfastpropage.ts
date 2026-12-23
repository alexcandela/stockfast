import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Authservice } from '../../core/services/authservice';

/** Page that explains the Pro plan. Information only: Pro cannot be bought yet. */
@Component({
  selector: 'app-stockfastpropage',
  imports: [RouterLink],
  templateUrl: './stockfastpropage.html',
  styleUrl: './stockfastpropage.scss',
})
export class Stockfastpropage {
  private readonly authService = inject(Authservice);

  readonly isLogged = this.authService.isLoggedIn();
  readonly isPro = this.isLogged && this.authService.getUserPlan()?.toLowerCase() === 'pro';
  readonly home = this.isLogged ? '/general' : '/login';

  readonly plans = [
    {
      name: 'Free',
      price: '0 €',
      period: 'para siempre',
      note: 'Para llevar tus compras y ventas.',
      items: ['Lotes, stock y ventas sin límite', 'Beneficio de cada venta', 'Resumen de este mes y del anterior'],
      pro: false,
      best: false,
      current: this.isLogged && !this.isPro,
    },
    {
      name: 'Pro mensual',
      price: '6,99 €',
      period: 'al mes',
      note: 'Para saber qué te deja dinero.',
      items: ['Todo lo de Free', 'Estadísticas por producto y por lote', 'Calculadora de compra', 'Resumen de cualquier mes'],
      pro: true,
      best: false,
      current: false,
    },
    {
      name: 'Pro anual',
      price: '69,90 €',
      period: 'al año',
      note: 'Sale a 5,83 € al mes.',
      items: ['Todo lo de Pro mensual', 'Pagas 10 meses y tienes 12', 'Un solo pago al año'],
      pro: true,
      best: true,
      current: false,
    },
  ];

  /** Same tools, in the same words, as the Pro menu of the dashboard. */
  readonly tools = [
    {
      icon: 'analytics',
      color: 'violet',
      title: 'Estadísticas',
      text: 'Cuánto ganas con cada producto y cada lote, qué lotes ya se han pagado solos, qué productos son estrellas o trampas y en qué precios y días vendes mejor.',
      ready: true,
    },
    {
      icon: 'money',
      color: 'green',
      title: 'Calculadora de compra',
      text: 'Antes de comprar un lote o un producto: cuánto pagar como mucho, según lo que ya has vendido.',
      ready: true,
    },
    {
      icon: 'seo',
      color: 'green',
      title: 'SEO',
      text: 'Ayuda para que tus anuncios se encuentren mejor, con títulos y descripciones más claros.',
      ready: false,
    },
    {
      icon: 'bot',
      color: 'amber',
      title: 'Automatización',
      text: 'Menos tareas repetitivas al llevar tu stock y tus ventas.',
      ready: false,
    },
    {
      icon: 'integrations',
      color: 'amber',
      title: 'Integraciones',
      text: 'Conecta Stockfast con otras herramientas que ya usas para vender.',
      ready: false,
    },
    {
      icon: 'api',
      color: 'violet',
      title: 'Acceso API',
      text: 'Usa tus datos de Stockfast desde tus propias aplicaciones.',
      ready: false,
    },
    {
      icon: 'support',
      color: 'green',
      title: 'Soporte',
      text: 'Atención prioritaria cuando tengas una duda o un problema.',
      ready: false,
    },
  ];

  readonly facts = [
    { title: 'No empiezas de cero', text: 'Pro usa las ventas que ya tienes registradas.' },
    {
      title: 'El beneficio es real',
      text: 'Al precio de venta se le resta la compra y la parte del envío de cada unidad.',
    },
    { title: 'Llegará muy pronto', text: 'Pro aún no se puede contratar. Mientras tanto, puedes usar Free.' },
  ];
}
