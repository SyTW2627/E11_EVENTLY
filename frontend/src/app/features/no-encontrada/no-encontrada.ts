import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IlustracionComponent } from '../../shared/components/ilustracion/ilustracion';
import { LogoComponent } from '../../shared/components/logo/logo';
import { IconComponent } from '../../shared/components/icon/icon';

// Página 404 para cualquier ruta que no exista.
@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink, IlustracionComponent, LogoComponent, IconComponent],
  template: `
    <section class="pagina pagina--estrecha">
      <div class="estado-vacio">
        <app-logo [tamano]="32" />
        <app-ilustracion nombre="no-encontrada" [ancho]="200" />
        <p class="codigo" aria-hidden="true">404</p>
        <h1 class="estado-vacio__titulo">Esta página no existe</h1>
        <p class="estado-vacio__texto">Puede que el enlace esté mal escrito o que la página se haya movido.</p>
        <a routerLink="/eventos" class="btn btn--primario"><app-icon name="flecha-izquierda" [size]="20" />Volver a los eventos</a>
      </div>
    </section>
  `,
  styles: `
    .codigo {
      margin: 0;
      font-size: 56px;
      letter-spacing: -0.02em;
      font-weight: var(--peso-extranegrita);
      line-height: 1;
      color: var(--color-marca);
    }
  `,
})
export class NoEncontradaComponent {}
