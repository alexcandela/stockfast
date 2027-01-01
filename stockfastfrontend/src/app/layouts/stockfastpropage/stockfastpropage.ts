import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Authservice } from '../../core/services/authservice';

const MONTHLY = 6.99;
const YEARLY = 69.9;

/** Worked out in cents, so 5.825 always rounds to 5,83. */
const euros = (amount: number) =>
  (Math.round(Number((amount * 100).toFixed(4))) / 100).toLocaleString('es-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + '\u00a0€';

/** Page that sells the Pro plan, the yearly one first. Pro cannot be bought yet, and the page says so. */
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

  readonly prices = {
    monthly: euros(MONTHLY),
    monthlyPerYear: euros(MONTHLY * 12),
    yearly: euros(YEARLY),
    yearlyPerMonth: euros(YEARLY / 12),
    saving: euros(MONTHLY * 12 - YEARLY),
  };

  /** What the yearly plan costs, as a % of twelve monthly payments. */
  readonly yearlyShare = (YEARLY / (MONTHLY * 12)) * 100;

  /** Only what already works. */
  readonly tools = [
    {
      icon: 'analytics',
      title: 'Estadísticas',
      text: 'Lo que ya has vendido, explicado.',
      answers: [
        'Cuánto ganas con cada producto y cada lote',
        'Qué lotes ya se han pagado solos',
        'Qué productos te conviene volver a comprar',
        'A qué precios y qué días vendes mejor',
        'Tu año resumido en una imagen para compartir',
      ],
    },
    {
      icon: 'money',
      title: 'Calculadora de compra',
      text: 'Las cuentas, antes de pagar.',
      answers: [
        'Cuánto ganarías con un lote o un producto',
        'Cuánto pagar como mucho por él',
        'Cuántas unidades vender para recuperar el dinero',
        'El precio mínimo para no perder',
      ],
    },
    {
      icon: 'filters',
      title: 'Simulador',
      text: 'Prueba un cambio antes de hacerlo.',
      answers: [
        'Cuánto habrías ganado con otro precio',
        'Cuántas ventas puedes perder si subes precios',
        'Si te compensan pocos caros o muchos baratos',
        'Hasta dónde llegas reinvirtiendo lo que ganas',
      ],
    },
    {
      icon: 'lupa',
      title: 'Lista de caza',
      text: 'Para mirarla en el móvil mientras buscas.',
      answers: [
        'Cuánto pagar como mucho por cada modelo',
        'Cuánto ganarías con el precio que te piden',
        'Qué modelos se te han acabado',
        'Los modelos nuevos que quieras seguir',
      ],
    },
  ];

  readonly comparison: { label: string; free: boolean | string; pro: boolean | string }[] = [
    { label: 'Lotes, stock y ventas', free: 'Sin límite', pro: 'Sin límite' },
    { label: 'Beneficio de cada venta', free: true, pro: true },
    { label: 'Resumen mes a mes', free: 'Este y el anterior', pro: 'Cualquier mes' },
    { label: 'Estadísticas', free: false, pro: true },
    { label: 'Calculadora de compra', free: false, pro: true },
    { label: 'Simulador', free: false, pro: true },
    { label: 'Lista de caza', free: false, pro: true },
  ];

  readonly upcoming = [
    { icon: 'bot', title: 'Automatización', text: 'Menos tareas repetitivas con tu stock y tus ventas.' },
    { icon: 'integrations', title: 'Integraciones', text: 'Conexión con otras herramientas que usas para vender.' },
    { icon: 'api', title: 'Acceso API', text: 'Tus datos, desde tus propias aplicaciones.' },
    { icon: 'support', title: 'Soporte', text: 'Atención prioritaria si tienes un problema.' },
  ];

  readonly facts = [
    { title: '¿Tengo que empezar de cero?', text: 'No. Pro usa las ventas que ya tienes registradas.' },
    {
      title: '¿El beneficio es real?',
      text: 'Sí. Al precio de venta se le resta la compra y la parte del envío de cada unidad.',
    },
    {
      title: '¿Puedo contratarlo ya?',
      text: 'Todavía no, llegará muy pronto. Mientras tanto, puedes usar Free.',
    },
  ];
}
