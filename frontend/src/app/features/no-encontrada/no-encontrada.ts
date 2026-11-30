import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

// Página 404 para cualquier ruta que no exista.
@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink],
  template: `
    <section class="pagina pagina--estrecha">
      <div class="estado-vacio">
        <p class="codigo" aria-hidden="true">404</p>
        <h1 class="estado-vacio__titulo">Esta página no existe</h1>
        <p class="estado-vacio__texto">Puede que el enlace esté mal escrito o que la página se haya movido.</p>
        <a routerLink="/eventos" class="btn btn--primario">Volver a los eventos</a>
      </div>
    </section>
  `,
  styles: `
    .codigo {
      margin: 0;
      font-size: 64px;
      font-weight: var(--peso-extranegrita);
      line-height: 1;
      color: var(--color-marca);
    }
  `,
})
export class NoEncontradaComponent {}
