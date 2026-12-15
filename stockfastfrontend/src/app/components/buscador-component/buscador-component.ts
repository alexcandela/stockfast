import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-buscador-component',
  templateUrl: './buscador-component.html',
  styleUrl: './buscador-component.scss',
})
export class BuscadorComponent {
  readonly placeholder = input('Buscar producto');
  readonly search = output<string>();

  onInputChange(event: Event) {
    this.search.emit((event.target as HTMLInputElement).value);
  }
}
