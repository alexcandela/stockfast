import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Authservice } from '../../core/services/authservice';
import { NotificationService } from '../../core/services/notification-service';
import { ThemeService } from '../../core/services/theme-service';

/** Landing: what the app does, the plans and the usual questions. Only promises what exists today. */
@Component({
  selector: 'app-stockfastpropage',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './stockfastpropage.html',
  styleUrl: './stockfastpropage.scss',
})
export class Stockfastpropage {
  private readonly authService = inject(Authservice);
  private readonly notificationService = inject(NotificationService);

  /** The screenshots have a dark and a light version. */
  readonly theme = inject(ThemeService).theme;
  readonly isLogged = this.authService.isLoggedIn();
  readonly isPro = this.isLogged && this.authService.getUserPlan()?.toLowerCase() === 'pro';

  readonly steps = [
    { icon: 'truck', title: 'Añade tus lotes', text: 'Lo que compras, a qué precio y cuánto costó el envío.' },
    { icon: 'stock', title: 'Controla el stock', text: 'Qué te queda, cuánto vale y cuánto puedes ganar.' },
    { icon: 'money', title: 'Registra las ventas', text: 'El beneficio se calcula solo, venta a venta.' },
  ];

  readonly free = [
    'Lotes, stock y ventas sin límite',
    'Beneficio real de cada venta',
    'Resumen de este mes y del anterior',
  ];
  readonly pro = ['Estadísticas por producto', 'Estadísticas por lote', 'Resumen de cualquier mes'];
  readonly soon = ['SEO', 'automatización', 'integraciones', 'acceso API', 'soporte prioritario'].join(', ');

  readonly questions = [
    {
      question: '¿Cómo se calcula el beneficio?',
      answer:
        'Es el precio de venta menos lo que pagaste por el producto y su parte del envío. El envío del lote se reparte a partes iguales entre todas sus unidades.',
    },
    {
      question: '¿Qué puedo hacer con el plan Free?',
      answer:
        'Añadir lotes, llevar el stock y registrar ventas, sin límite de productos. El resumen mensual muestra este mes y el anterior.',
    },
    {
      question: 'Si me paso a Pro, ¿empiezo de cero?',
      answer: 'No. Las estadísticas usan las ventas que ya tienes registradas, así que las verás desde el primer momento.',
    },
    {
      question: '¿Cuándo podré contratar Pro?',
      answer: 'Muy pronto. Las suscripciones todavía no están abiertas; mientras tanto puedes usar el plan Free.',
    },
  ];

  goTo(section: HTMLElement) {
    section.scrollIntoView();
  }

  subscribe() {
    this.notificationService.info('Las suscripciones estarán disponibles muy pronto');
  }
}
