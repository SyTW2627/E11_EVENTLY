import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

// Página 404 para cualquier ruta que no exista.
@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink],
  template: `
    <section class="flex flex-col items-center justify-center text-center py-20 px-4">
      <p class="text-6xl font-extrabold text-[var(--color-marca)]" aria-hidden="true">404</p>
      <h1 class="mt-4 text-2xl font-extrabold text-[var(--color-texto)]">Esta página no existe</h1>
      <p class="mt-2 max-w-md text-[var(--color-texto-secundario)]">
        Puede que el enlace esté mal escrito o que la página se haya movido.
      </p>
      <a routerLink="/eventos" class="btn-primary mt-8">Volver a los eventos</a>
    </section>
  `,
})
export class NoEncontradaComponent {}
