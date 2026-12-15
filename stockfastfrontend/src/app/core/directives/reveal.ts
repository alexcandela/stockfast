import { afterNextRender, Directive, ElementRef, inject } from '@angular/core';

/** Scrolls its list just enough to show the element when it appears (inline row forms). */
@Directive({ selector: '[appReveal]' })
export class Reveal {
  constructor() {
    const element: HTMLElement = inject(ElementRef).nativeElement;
    afterNextRender(() => element.scrollIntoView({ block: 'nearest' }));
  }
}
