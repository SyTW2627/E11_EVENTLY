import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EventoCalendario } from '../../../core/models/calendario.model';
import { fechaLarga, horaLocal } from '../../../core/utils/calendario.utils';
import { claseDeporte, iconoDeporte } from '../../icons/deportes';
import { IconComponent } from '../icon/icon';

// Detalle de un día del calendario: eventos con hora, lugar, rol y enlace a la ficha.
@Component({
  selector: 'app-calendario-dia',
  imports: [RouterLink, IconComponent],
  template: `
    <section class="dia" aria-labelledby="dia-titulo">
      <h4 id="dia-titulo" class="dia__titulo">{{ titulo() }}</h4>
      @if (eventos().length === 0) {
        <p class="dia__vacio">No tienes eventos este día.</p>
      } @else {
        <ul class="dia__lista">
          @for (ev of eventos(); track ev._id) {
            <li class="dia__evento {{ deporte(ev.disciplina) }}" [class.dia__evento--pasado]="ev.finalizado">
              <span class="icono-deporte icono-deporte--pequeno" aria-hidden="true"><app-icon [name]="icono(ev.disciplina)" [size]="18" /></span>
              <div class="dia__info">
                <a class="dia__enlace" [routerLink]="['/eventos', ev._id]">{{ ev.titulo }}</a>
                <span class="dia__meta">
                  <span class="dia__dato"><app-icon name="reloj" [size]="14" /><span><time [attr.datetime]="ev.fechaInicio">{{ hora(ev.fechaInicio) }}</time>–{{ hora(ev.fechaFin) }}</span></span>
                  <span class="dia__dato"><app-icon name="ubicacion" [size]="14" /><span>{{ ev.ubicacion.instalacion }}, {{ ev.ubicacion.zona }}</span></span>
                </span>
              </div>
              @if (ev.rol === 'organizador') {
                <span class="insignia insignia--organizador insignia--pequena"><app-icon name="organizador" [size]="12" />Organizas</span>
              } @else {
                <span class="insignia insignia--inscrito insignia--pequena"><app-icon name="check" [size]="12" />Inscrito</span>
              }
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .dia { margin-top: var(--espacio-5); padding-top: var(--espacio-4); border-top: 1px solid var(--color-borde-tarjeta); }
    .dia__titulo { margin: 0 0 var(--espacio-3); font-size: var(--texto-cuerpo); font-weight: var(--peso-extranegrita); }
    .dia__titulo::first-letter { text-transform: uppercase; }
    .dia__vacio { margin: 0; color: var(--color-texto-secundario); font-size: var(--texto-secundario); }
    .dia__lista { display: flex; flex-direction: column; gap: var(--espacio-2); margin: 0; padding: 0; list-style: none; }
    .dia__evento {
      display: flex; align-items: center; gap: var(--espacio-3); padding: var(--espacio-3);
      border: 1px solid var(--color-borde-tarjeta); border-left: 4px solid var(--deporte-acento);
      border-radius: var(--radio-control); background: var(--color-superficie);
    }
    .dia__evento--pasado { background: var(--color-superficie-hundida); }
    .dia__info { display: flex; flex: 1; flex-direction: column; min-width: 0; gap: 2px; }
    .dia__enlace { font-weight: var(--peso-extranegrita); color: var(--color-texto); text-decoration: underline; text-underline-offset: 3px; overflow-wrap: anywhere; }
    .dia__enlace:hover { color: var(--color-marca); }
    .dia__meta { display: flex; flex-wrap: wrap; gap: 2px var(--espacio-3); font-size: var(--texto-secundario); color: var(--color-texto-secundario); }
    .dia__dato { display: inline-flex; align-items: flex-start; gap: 4px; }
    .dia__dato app-icon { margin-top: 3px; flex-shrink: 0; }
  `,
})
export class CalendarioDiaComponent {
  readonly fecha = input.required<Date>();
  readonly eventos = input<EventoCalendario[]>([]);

  readonly titulo = computed(() => fechaLarga(this.fecha()));

  hora(iso: string): string {
    return horaLocal(iso);
  }

  deporte(disciplina: string): string {
    return claseDeporte(disciplina);
  }

  icono(disciplina: string) {
    return iconoDeporte(disciplina);
  }
}
