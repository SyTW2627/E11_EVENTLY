import { Component, signal } from '@angular/core';
import { inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Subject, catchError, map, of, switchMap, tap } from 'rxjs';
import { UsuariosService } from '../../../core/services/usuarios';
import { EventoCalendario } from '../../../core/models/calendario.model';
import { mensajeDeError } from '../../../core/models';
import { MesAnio, mesDe, mesParam } from '../../../core/utils/calendario.utils';
import { CalendarComponent } from '../../../shared/components/calendario/calendario';
import { IconComponent } from '../../../shared/components/icon/icon';

// Sección «Mi calendario» del perfil: pide a la API solo los eventos del mes visible y los recarga al
// cambiar de mes (switchMap cancela la petición anterior si se pasa de mes rápido).
@Component({
  selector: 'app-mi-calendario',
  imports: [CalendarComponent, IconComponent, RouterLink],
  template: `
    <section class="tarjeta" aria-labelledby="titulo-calendario">
      <div class="cabecera">
        <h2 id="titulo-calendario" class="seccion__titulo">Mi calendario</h2>
        @if (cargando()) { <span class="estado" aria-hidden="true">Cargando eventos…</span> }
      </div>

      @if (error()) {
        <div class="aviso aviso--peligro aviso--con-icono mb-4" role="alert">
          <app-icon name="error" [size]="20" />
          <span class="flex-1">{{ error() }}</span>
          <button type="button" class="btn btn--secundario btn--pequeno" (click)="cargar()">Reintentar</button>
        </div>
      }

      <app-calendar [mes]="mes()" [eventos]="eventos()" [cargando]="cargando()" (mesCambiado)="cambiarMes($event)" />

      @if (!cargando() && !error() && eventos().length === 0) {
        <p class="vacio">
          No tienes eventos en este mes.
          <a routerLink="/eventos" class="enlace-secundario">Explora el tablón</a>
        </p>
      }
    </section>
  `,
  styles: `
    .cabecera { display: flex; align-items: baseline; justify-content: space-between; gap: var(--espacio-3); margin-bottom: var(--espacio-4); }
    .seccion__titulo { margin: 0; }
    .estado { font-size: var(--texto-secundario); color: var(--color-texto-secundario); }
    .vacio { margin: var(--espacio-4) 0 0; color: var(--color-texto-secundario); font-size: var(--texto-secundario); }
  `,
})
export class MiCalendarioComponent {
  private usuarios = inject(UsuariosService);
  private peticiones = new Subject<MesAnio>();

  readonly mes = signal<MesAnio>(mesDe(new Date()));
  readonly eventos = signal<EventoCalendario[]>([]);
  readonly cargando = signal(true);
  readonly error = signal('');

  constructor() {
    this.peticiones
      .pipe(
        tap(() => {
          this.cargando.set(true);
          this.error.set('');
        }),
        switchMap((mes) =>
          this.usuarios.calendario(mesParam(mes)).pipe(
            map((res) => ({ eventos: res.eventos, error: '' })),
            catchError((err) => of({ eventos: [] as EventoCalendario[], error: mensajeDeError(err, 'No se pudo cargar tu calendario.') }))
          )
        ),
        takeUntilDestroyed()
      )
      .subscribe(({ eventos, error }) => {
        this.eventos.set(eventos);
        this.error.set(error);
        this.cargando.set(false);
      });
    this.cargar();
  }

  cambiarMes(mes: MesAnio): void {
    this.mes.set(mes);
    this.eventos.set([]);
    this.cargar();
  }

  cargar(): void {
    this.peticiones.next(this.mes());
  }
}
