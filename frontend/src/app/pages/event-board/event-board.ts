import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EventCardComponent } from '../../components/event-card/event-card';
import { IconComponent } from '../../shared/components/icon/icon';
import { IlustracionComponent } from '../../shared/components/ilustracion/ilustracion';
import { MapaComponent } from '../../shared/components/mapa/mapa';
import { marcadoresDeEventos } from '../../shared/components/mapa/popup-evento';
import { latLngDe } from '../../core/utils/geo.utils';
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

type Vista = 'lista' | 'mapa';

// Tablón público de eventos: búsqueda, filtros sincronizados con la URL y carga progresiva.
@Component({
  selector: 'app-event-board',
  imports: [EventCardComponent, FormsModule, RouterLink, IconComponent, IlustracionComponent, MapaComponent],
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

  // Vista Lista / Mapa (?vista=mapa). El mapa carga sus propios datos con los mismos filtros.
  readonly vista = signal<Vista>('lista');
  readonly eventosMapa = signal<Evento[]>([]);
  readonly totalMapa = signal(0);
  readonly cargandoMapa = signal(false);
  readonly errorMapa = signal('');
  private mapaDesactualizado = true;
  readonly marcadores = computed(() => marcadoresDeEventos(this.eventosMapa()));
  readonly sinUbicacion = computed(() => this.eventosMapa().filter((e) => !latLngDe(e)));
  readonly etiquetaMapa = computed(() => {
    const n = this.marcadores().length;
    return n === 1 ? 'Mapa con 1 evento' : `Mapa con ${n} eventos`;
  });

  ngOnInit(): void {
    // Los filtros se leen de la URL para que se puedan compartir y sobrevivan a una recarga
    const query = this.route.snapshot.queryParamMap;
    for (const clave of Object.keys(FILTROS_VACIOS) as (keyof FiltrosEventos)[]) {
      const valor = query.get(clave);
      if (valor) (this.filtros as Record<string, string>)[clave] = valor;
    }
    if (query.get('vista') === 'mapa') this.vista.set('mapa');
    this.cargarEventos();
  }

  cargarEventos(): void {
    this.isLoading.set(true);
    this.errorMensaje.set('');
    this.hayFiltros.set(Object.values(this.filtros).some((v) => v.trim() !== ''));
    const { q, ...avanzados } = this.filtros;
    this.numFiltrosAvanzados.set(Object.values(avanzados).filter((v) => v.trim() !== '').length);
    this.mapaDesactualizado = true;
    if (this.vista() === 'mapa') this.cargarMapa();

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

  cambiarVista(vista: Vista): void {
    if (this.vista() === vista) return;
    this.vista.set(vista);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { vista: vista === 'mapa' ? 'mapa' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    if (vista === 'mapa' && this.mapaDesactualizado) this.cargarMapa();
  }

  cargarMapa(): void {
    this.mapaDesactualizado = false;
    this.cargandoMapa.set(true);
    this.errorMapa.set('');
    this.eventosService.listarParaMapa(this.filtros).subscribe({
      next: ({ eventos, total }) => {
        this.eventosMapa.set(eventos);
        this.totalMapa.set(total);
        this.cargandoMapa.set(false);
      },
      error: (err) => {
        this.errorMapa.set(mensajeDeError(err, 'No se pudo cargar el mapa de eventos.'));
        this.cargandoMapa.set(false);
        this.mapaDesactualizado = true;
      },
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
      queryParamsHandling: 'merge',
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
