import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ChatService, ConexionChat, EstadoConexion } from '../../../core/services/chat';
import { MAX_TEXTO_MENSAJE, MensajeChat, RespuestaMensajes } from '../../../core/models/mensaje.model';
import { esErrorApp, mensajeDeError } from '../../../core/models';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog';
import { IconComponent } from '../../../shared/components/icon/icon';

// Margen (px) para considerar que el usuario está leyendo el final de la conversación
const UMBRAL_FINAL = 80;
// Si no hay tiempo real, se consulta la API cada INTERVALO_SONDEO ms
export const INTERVALO_SONDEO = 5000;

// Chat de la ficha de un evento. El backend decide quién puede leer y escribir; aquí solo se
// refleja (bloqueado, solo lectura) y se mantiene la lista al día con Socket.IO o, si no conecta,
// consultando la API periódicamente.
@Component({
  selector: 'app-chat-evento',
  imports: [DatePipe, RouterLink, ConfirmDialogComponent, IconComponent],
  templateUrl: './chat-evento.html',
  styleUrl: './chat-evento.scss',
})
export class ChatEventoComponent {
  private chat = inject(ChatService);
  private injector = inject(Injector);

  readonly eventoId = input.required<string>();
  // Organizador o inscrito según la ficha; el backend lo vuelve a comprobar en cada petición
  readonly participa = input(false);
  readonly autenticado = input(false);
  readonly usuarioId = input<string | null>(null);
  readonly organizo = input(false);

  readonly maximo = MAX_TEXTO_MENSAJE;
  private readonly lista = viewChild<ElementRef<HTMLElement>>('lista');
  private readonly campo = viewChild<ElementRef<HTMLTextAreaElement>>('campo');

  // Orden cronológico (el más antiguo primero)
  readonly mensajes = signal<MensajeChat[]>([]);
  readonly cargando = signal(false);
  readonly cargandoAnteriores = signal(false);
  readonly hayMas = signal(false);
  readonly error = signal('');
  readonly bloqueado = signal(false);
  readonly soloLectura = signal(false);
  readonly motivoSoloLectura = signal('');
  readonly conexion = signal<EstadoConexion>('conectando');
  readonly hayNuevos = signal(false);

  readonly texto = signal('');
  readonly enviando = signal(false);
  readonly errorEnvio = signal('');
  readonly aBorrar = signal<MensajeChat | null>(null);
  readonly borrando = signal(false);

  readonly longitud = computed(() => [...this.texto()].length);
  readonly restantes = computed(() => this.maximo - this.longitud());
  readonly puedeEnviar = computed(() => !this.enviando() && this.texto().trim().length > 0 && this.restantes() >= 0);
  readonly accesible = computed(() => this.participa() && !this.bloqueado());

  private cursor: string | null = null;
  private conexionActiva: ConexionChat | null = null;
  private sondeo: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Se (re)inicia al cambiar de evento o al inscribirse / darse de baja en la ficha
    effect(() => {
      const id = this.eventoId();
      const participa = this.participa();
      untracked(() => (participa ? this.iniciar(id) : this.detener()));
    });
    inject(DestroyRef).onDestroy(() => this.detener());
  }

  private iniciar(id: string): void {
    this.detener();
    this.bloqueado.set(false);
    this.mensajes.set([]);
    this.cursor = null;
    this.cargando.set(true);
    this.error.set('');
    this.chat.listar(id).subscribe({
      next: (res) => {
        this.aplicarEstado(res);
        this.mensajes.set([...res.mensajes].reverse());
        this.hayMas.set(res.hayMas);
        this.cursor = res.cursor;
        this.cargando.set(false);
        this.alFinal('auto');
      },
      error: (err) => {
        this.cargando.set(false);
        if (this.esProhibido(err)) return;
        this.error.set(mensajeDeError(err, 'No se pudieron cargar los mensajes.'));
      },
    });

    this.conexionActiva = this.chat.conectar(id, {
      mensaje: (m) => this.agregar([m]),
      borrado: (idMensaje) => this.marcarBorrado(idMensaje),
      soloLectura: (motivo) => {
        this.soloLectura.set(true);
        this.motivoSoloLectura.set(motivo);
      },
      expulsado: () => this.bloquear(),
      conexion: (estado, unido) => this.alCambiarConexion(estado, unido),
    });
  }

  reintentar(): void {
    this.iniciar(this.eventoId());
  }

  private detener(): void {
    this.conexionActiva?.cerrar();
    this.conexionActiva = null;
    this.pararSondeo();
  }

  private bloquear(): void {
    this.detener();
    this.bloqueado.set(true);
    this.mensajes.set([]);
  }

  private esProhibido(err: unknown): boolean {
    if (esErrorApp(err) && err.status === 403) {
      this.bloquear();
      return true;
    }
    return false;
  }

  private aplicarEstado(res: RespuestaMensajes): void {
    this.soloLectura.set(res.soloLectura);
    this.motivoSoloLectura.set(res.motivoSoloLectura ?? '');
  }

  // Sin tiempo real se consulta la API cada pocos segundos; al recuperarlo se sincroniza una vez
  // (pueden haberse perdido mensajes durante el corte) y se deja de consultar.
  private alCambiarConexion(estado: EstadoConexion, unido: boolean): void {
    this.conexion.set(estado);
    if (estado === 'reconectando' && !this.sondeo) {
      this.sondeo = setInterval(() => this.sincronizar(), INTERVALO_SONDEO);
    }
    if (estado === 'conectado' && unido) {
      this.pararSondeo();
      this.sincronizar();
    }
  }

  private pararSondeo(): void {
    if (this.sondeo) clearInterval(this.sondeo);
    this.sondeo = null;
  }

  // Trae la página más reciente y la combina con lo que ya hay (nuevos y borrados)
  sincronizar(): void {
    this.chat.listar(this.eventoId()).subscribe({
      next: (res) => {
        this.aplicarEstado(res);
        this.agregar(res.mensajes);
      },
      error: (err) => this.esProhibido(err),
    });
  }

  // Añade o actualiza mensajes sin duplicar (el propio llega por la API y por el socket)
  private agregar(nuevos: MensajeChat[]): void {
    const actuales = new Map(this.mensajes().map((m) => [m._id, m]));
    let hayAlgunoNuevo = false;
    for (const m of nuevos) {
      if (!actuales.has(m._id)) hayAlgunoNuevo = true;
      actuales.set(m._id, m);
    }
    const abajo = this.estaAlFinal();
    // Los _id de MongoDB crecen con el tiempo: ordenarlos como texto da el orden cronológico
    this.mensajes.set([...actuales.values()].sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0)));
    if (!hayAlgunoNuevo) return;
    if (abajo) this.alFinal('smooth');
    else this.hayNuevos.set(true);
  }

  private marcarBorrado(id: string): void {
    this.mensajes.update((lista) => lista.map((m) => (m._id === id ? { ...m, borrado: true, texto: null } : m)));
  }

  cargarAnteriores(): void {
    if (!this.cursor || this.cargandoAnteriores()) return;
    const el = this.lista()?.nativeElement;
    const altoAntes = el?.scrollHeight ?? 0;
    this.cargandoAnteriores.set(true);
    this.chat.listar(this.eventoId(), this.cursor).subscribe({
      next: (res) => {
        const ids = new Set(this.mensajes().map((m) => m._id));
        this.mensajes.update((lista) => [...[...res.mensajes].reverse().filter((m) => !ids.has(m._id)), ...lista]);
        this.hayMas.set(res.hayMas);
        this.cursor = res.cursor;
        this.cargandoAnteriores.set(false);
        // Mantiene a la vista el mensaje que se estaba leyendo (sin saltos)
        afterNextRender(() => el && (el.scrollTop += el.scrollHeight - altoAntes), { injector: this.injector });
      },
      error: (err) => {
        this.cargandoAnteriores.set(false);
        if (!this.esProhibido(err)) this.error.set(mensajeDeError(err, 'No se pudieron cargar los mensajes anteriores.'));
      },
    });
  }

  alPulsarTecla(evento: KeyboardEvent): void {
    // Enter envía; Mayús+Enter (o Enter mientras se compone un carácter) añade una línea
    if (evento.key !== 'Enter' || evento.shiftKey || evento.isComposing) return;
    evento.preventDefault();
    this.enviar();
  }

  enviar(): void {
    if (!this.puedeEnviar()) return;
    this.enviando.set(true);
    this.errorEnvio.set('');
    this.chat.enviar(this.eventoId(), this.texto()).subscribe({
      next: (res) => {
        this.enviando.set(false);
        this.texto.set('');
        this.agregar([res.mensaje]);
        this.alFinal('smooth');
        this.campo()?.nativeElement.focus();
      },
      error: (err) => {
        this.enviando.set(false);
        if (this.esProhibido(err)) return;
        if (esErrorApp(err) && err.status === 409) this.sincronizar(); // ha pasado a solo lectura
        this.errorEnvio.set(mensajeDeError(err, 'No se pudo enviar el mensaje.'));
      },
    });
  }

  puedeBorrar(m: MensajeChat): boolean {
    return !m.borrado && (this.organizo() || m.autor._id === this.usuarioId());
  }

  confirmarBorrado(): void {
    const m = this.aBorrar();
    if (!m) return;
    this.borrando.set(true);
    this.chat.borrar(this.eventoId(), m._id).subscribe({
      next: () => {
        this.marcarBorrado(m._id);
        this.cerrarBorrado();
      },
      error: (err) => {
        this.cerrarBorrado();
        if (!this.esProhibido(err)) this.errorEnvio.set(mensajeDeError(err, 'No se pudo eliminar el mensaje.'));
      },
    });
  }

  cerrarBorrado(): void {
    this.borrando.set(false);
    this.aBorrar.set(null);
  }

  verNuevos(): void {
    this.alFinal('smooth');
  }

  alDesplazar(): void {
    if (this.estaAlFinal()) this.hayNuevos.set(false);
  }

  esHoy(fecha: string): boolean {
    return new Date(fecha).toDateString() === new Date().toDateString();
  }

  private estaAlFinal(): boolean {
    const el = this.lista()?.nativeElement;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < UMBRAL_FINAL;
  }

  private alFinal(comportamiento: ScrollBehavior): void {
    this.hayNuevos.set(false);
    afterNextRender(
      () => {
        const el = this.lista()?.nativeElement;
        el?.scrollTo?.({ top: el.scrollHeight, behavior: comportamiento });
      },
      { injector: this.injector }
    );
  }
}
