import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TemaService } from './core/services/tema';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = signal('app-deportes');

  // Se crea al arrancar para aplicar el tema guardado (también a la barra del navegador móvil)
  private readonly tema = inject(TemaService);
}
