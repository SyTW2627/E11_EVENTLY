import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EventCardComponent } from '../../components/event-card/event-card';
import { IconComponent } from '../../shared/components/icon/icon';
import { IlustracionComponent } from '../../shared/components/ilustracion/ilustracion';
import { EventosService } from '../../core/services/eventos';
import { AuthService } from '../../core/services/auth';
import { ToastService } from '../../core/services/toast';
import {
  Evento,
  FiltrosEventos,
  OPCIONES_DISCIPLINA,
  OPCIONES_NIVEL_EVENTO,
  mensajeDeError,
} from '../../core/models';

// Los tipos viven en core/models; se reexportan por compatibilidad
export type { Evento, RespuestaEventos } from '../../core/models';

const TAMANO_PAGINA = 12;
const FILTROS_VACIOS: Required<FiltrosEventos> = { q: '', disciplina: '', nivel: '', zona: '', fecha: '' };

// Tablón público de eventos: búsqueda, filtros sincronizados con la URL y carga progresiva.
@Component({
  selector: 'app-event-board',
  imports: [EventCardComponent, FormsModule, RouterLink, IconComponent, IlustracionComponent],
  templateUrl: './event-board.html',
  styleUrls: ['./event-board.scss']
})
export class EventBoardComponent implements OnInit {
  private eventosService = inject(EventosService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly disciplinas = OPCIONES_DISCIPLINA;
  readonly niveles = OPCIONES_NIVEL_EVENTO;

  eventos = signal<Evento[]>([]);
  total = signal(0);
  pagina = signal(1);
  totalPaginas = signal(0);
  isLoading = signal(true);
  cargandoMas = signal(false);
  errorMensaje = signal('');
  procesandoEventoId = signal<string | null>(null);

  readonly usuarioId = computed(() => this.authService.usuario()?._id ?? null);
  readonly estaAutenticado = this.authService.estaAutenticado;
  readonly hayMas = computed(() => this.pagina() < this.totalPaginas());

  filtros: Required<FiltrosEventos> = { ...FILTROS_VACIOS };

  readonly hayFiltros = signal(false);
  // En móvil los filtros avanzados se pliegan para que se vean antes los eventos
  readonly filtrosAbiertos = signal(false);
  readonly numFiltrosAvanzados = signal(0);

  ngOnInit(): void {
    // Los filtros se leen de la URL para que se puedan compartir y sobrevivan a una recarga
    const query = this.route.snapshot.queryParamMap;
    for (const clave of Object.keys(FILTROS_VACIOS) as (keyof FiltrosEventos)[]) {
      const valor = query.get(clave);
      if (valor) (this.filtros as Record<string, string>)[clave] = valor;
    }
    this.cargarEventos();
  }

  cargarEventos(): void {
    this.isLoading.set(true);
    this.errorMensaje.set('');
    this.hayFiltros.set(Object.values(this.filtros).some((v) => v.trim() !== ''));
    const { q, ...avanzados } = this.filtros;
    this.numFiltrosAvanzados.set(Object.values(avanzados).filter((v) => v.trim() !== '').length);

    this.eventosService.listar(this.filtros, 1, TAMANO_PAGINA).subscribe({
      next: (res) => {
        this.eventos.set(res.eventos ?? []);
        this.total.set(res.paginacion?.total ?? res.eventos?.length ?? 0);
        this.pagina.set(res.paginacion?.pagina ?? 1);
        this.totalPaginas.set(res.paginacion?.totalPaginas ?? 1);
        this.isLoading.set(false);
      },
      error: (err) => {
        this.errorMensaje.set(mensajeDeError(err, 'No se pudieron cargar los eventos.'));
        this.isLoading.set(false);
      }
    });
  }

  cargarMas(): void {
    if (this.cargandoMas() || !this.hayMas()) return;
    this.cargandoMas.set(true);
    this.eventosService.listar(this.filtros, this.pagina() + 1, TAMANO_PAGINA).subscribe({
      next: (res) => {
        // Se evitan duplicados si alguien ha publicado un evento entre una página y otra
        const ids = new Set(this.eventos().map((e) => e._id));
        this.eventos.update((lista) => [...lista, ...res.eventos.filter((e) => !ids.has(e._id))]);
        this.pagina.set(res.paginacion.pagina);
        this.totalPaginas.set(res.paginacion.totalPaginas);
        this.total.set(res.paginacion.total);
        this.cargandoMas.set(false);
      },
      error: (err) => {
        this.toast.error(mensajeDeError(err, 'No se pudieron cargar más eventos.'));
        this.cargandoMas.set(false);
      }
    });
  }

  aplicarFiltros(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: Object.fromEntries(Object.entries(this.filtros).map(([k, v]) => [k, v.trim() || null])),
      replaceUrl: true,
    });
    this.cargarEventos();
  }

  limpiarFiltros(): void {
    this.filtros = { ...FILTROS_VACIOS };
    this.aplicarFiltros();
  }

  inscribirse(eventoId: string): void {
    // Sin sesión, se lleva al login y se vuelve después al detalle del evento
    if (!this.authService.haySesionVigente()) {
      this.toast.info('Inicia sesión para apuntarte a un evento.');
      this.router.navigate(['/login'], { queryParams: { redirect: `/eventos/${eventoId}` } });
      return;
    }

    this.procesandoEventoId.set(eventoId);
    this.eventosService.inscribirse(eventoId).subscribe({
      next: (res) => {
        this.reemplazar(res.evento);
        this.toast.exito(res.mensaje || 'Inscripción realizada correctamente');
        this.procesandoEventoId.set(null);
      },
      error: (err) => {
        this.toast.error(mensajeDeError(err, 'No se pudo completar la inscripción.'));
        this.procesandoEventoId.set(null);
        // El evento puede haber cambiado (se ha llenado, se ha cancelado...): se refresca
        this.refrescar(eventoId);
      }
    });
  }

  darseDeBaja(eventoId: string): void {
    this.procesandoEventoId.set(eventoId);
    this.eventosService.darseDeBaja(eventoId).subscribe({
      next: (res) => {
        this.reemplazar(res.evento);
        this.toast.exito(res.mensaje || 'Baja realizada correctamente');
        this.procesandoEventoId.set(null);
      },
      error: (err) => {
        this.toast.error(mensajeDeError(err, 'No se pudo procesar la baja.'));
        this.procesandoEventoId.set(null);
        this.refrescar(eventoId);
      }
    });
  }

  private reemplazar(evento: Evento): void {
    this.eventos.update((lista) => lista.map((ev) => (ev._id === evento._id ? evento : ev)));
  }

  private refrescar(eventoId: string): void {
    this.eventosService.obtener(eventoId).subscribe({ next: (res) => this.reemplazar(res.evento), error: () => {} });
  }
}
