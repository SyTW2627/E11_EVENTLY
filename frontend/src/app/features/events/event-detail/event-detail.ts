import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { EventosService } from '../../../core/services/eventos';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast';
import { ChatEventoComponent } from '../chat-evento/chat-evento';
import { ErrorApp, Evento, esErrorApp, mensajeDeError } from '../../../core/models';
import {
  NOMBRE_ESTADO,
  estadoEvento,
  estaInscrito,
  esOrganizador,
  nombreDisciplina,
  nombreNivel,
  plazasLibres,
  porcentajeOcupacion,
} from '../../../core/utils/evento.utils';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { IconComponent } from '../../../shared/components/icon/icon';
import { IlustracionComponent } from '../../../shared/components/ilustracion/ilustracion';
import { MapaComponent, MarcadorMapa } from '../../../shared/components/mapa/mapa';
import { enlaceComoLlegar, enlaceOpenStreetMap, latLngDe } from '../../../core/utils/geo.utils';
import { claseDeporte, iconoDeporte } from '../../../shared/icons/deportes';
import { ICONO_ESTADO } from '../../../shared/icons/estados';

// Ficha de un evento: datos completos, ocupación, participantes y acciones según el usuario.
@Component({
  selector: 'app-event-detail',
  imports: [DatePipe, RouterLink, ConfirmDialogComponent, IconComponent, IlustracionComponent, MapaComponent, ChatEventoComponent],
  templateUrl: './event-detail.html',
  styleUrl: './event-detail.scss',
})
export class EventDetailComponent {
  private eventosService = inject(EventosService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private title = inject(Title);

  // Parámetro :id de la ruta (withComponentInputBinding)
  readonly id = input.required<string>();

  readonly evento = signal<Evento | null>(null);
  readonly cargando = signal(true);
  readonly error = signal<ErrorApp | null>(null);
  readonly procesando = signal(false);
  readonly confirmandoCancelacion = signal(false);
  readonly confirmandoBaja = signal(false);

  readonly usuarioId = computed(() => this.authService.usuario()?._id ?? null);
  readonly estaAutenticado = this.authService.estaAutenticado;
  readonly estado = computed(() => (this.evento() ? estadoEvento(this.evento()!) : 'abierto'));
  readonly nombreEstado = computed(() => NOMBRE_ESTADO[this.estado()]);
  readonly organizo = computed(() => !!this.evento() && esOrganizador(this.evento()!, this.usuarioId()));
  readonly inscrito = computed(() => !!this.evento() && estaInscrito(this.evento()!, this.usuarioId()));
  readonly plazas = computed(() => (this.evento() ? plazasLibres(this.evento()!) : 0));
  readonly porcentaje = computed(() => (this.evento() ? porcentajeOcupacion(this.evento()!) : 0));
  readonly disciplina = computed(() => nombreDisciplina(this.evento()?.disciplina ?? ''));
  readonly iconoDeporte = computed(() => iconoDeporte(this.evento()?.disciplina ?? ''));
  readonly claseDeporte = computed(() => claseDeporte(this.evento()?.disciplina ?? ''));
  readonly iconoEstado = computed(() => ICONO_ESTADO[this.estado()]);
  readonly nivel = computed(() => nombreNivel(this.evento()?.nivel ?? ''));
  // Ubicación en el mapa: solo si el evento tiene coordenadas (los antiguos muestran solo la dirección)
  readonly coordenadas = computed(() => latLngDe(this.evento()));
  readonly marcadorFicha = computed<MarcadorMapa[]>(() => {
    const ev = this.evento();
    const punto = this.coordenadas();
    if (!ev || !punto) return [];
    return [{ id: ev._id, ...punto, disciplina: ev.disciplina, titulo: `${ev.ubicacion.instalacion}, ${ev.ubicacion.zona}` }];
  });
  readonly enlaceLlegar = computed(() => (this.coordenadas() ? enlaceComoLlegar(this.coordenadas()!) : ''));
  readonly enlaceOsm = computed(() => (this.coordenadas() ? enlaceOpenStreetMap(this.coordenadas()!) : ''));
  readonly editable = computed(() => this.organizo() && this.estado() !== 'cancelado' && this.estado() !== 'finalizado');

  constructor() {
    // Se recarga si cambia el id (navegar de un evento a otro reutiliza el componente)
    effect(() => {
      const id = this.id();
      untracked(() => this.cargar(id));
    });
  }

  cargar(id = this.id()): void {
    this.cargando.set(true);
    this.error.set(null);
    this.eventosService.obtener(id).subscribe({
      next: (res) => {
        this.evento.set(res.evento);
        this.title.setTitle(`${res.evento.titulo} · Evently`);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(esErrorApp(err) ? err : { status: 0, mensaje: mensajeDeError(err) });
        this.cargando.set(false);
      },
    });
  }

  inscribirse(): void {
    if (!this.authService.haySesionVigente()) {
      this.router.navigate(['/login'], { queryParams: { redirect: `/eventos/${this.id()}` } });
      return;
    }
    this.procesando.set(true);
    this.eventosService.inscribirse(this.id()).subscribe({
      next: (res) => this.alTerminar(res.evento, res.mensaje || '¡Te has apuntado!'),
      error: (err) => this.alFallar(err, 'No se pudo completar la inscripción.'),
    });
  }

  darseDeBaja(): void {
    this.procesando.set(true);
    this.eventosService.darseDeBaja(this.id()).subscribe({
      next: (res) => {
        this.confirmandoBaja.set(false);
        this.alTerminar(res.evento, res.mensaje || 'Te has dado de baja.');
      },
      error: (err) => {
        this.confirmandoBaja.set(false);
        this.alFallar(err, 'No se pudo procesar la baja.');
      },
    });
  }

  cancelarEvento(): void {
    this.procesando.set(true);
    this.eventosService.cancelar(this.id()).subscribe({
      next: (res) => {
        this.confirmandoCancelacion.set(false);
        this.alTerminar(res.evento, 'Evento cancelado. Los inscritos lo verán como cancelado.');
      },
      error: (err) => {
        this.confirmandoCancelacion.set(false);
        this.alFallar(err, 'No se pudo cancelar el evento.');
      },
    });
  }

  private alTerminar(evento: Evento, mensaje: string): void {
    this.evento.set(evento);
    this.procesando.set(false);
    this.toast.exito(mensaje);
  }

  // Tras un error (por ejemplo, el evento se acaba de llenar) se recarga para mostrar el estado real
  private alFallar(err: unknown, porDefecto: string): void {
    this.procesando.set(false);
    if (esErrorApp(err) && err.status === 401) return; // el interceptor ya ha llevado al login
    this.toast.error(mensajeDeError(err, porDefecto));
    this.eventosService.obtener(this.id()).subscribe({ next: (res) => this.evento.set(res.evento), error: () => {} });
  }
}
