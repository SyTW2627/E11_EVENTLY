import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { EventosService } from '../../../core/services/eventos';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast';
import {
  DatosEvento,
  Disciplina,
  Evento,
  NivelEvento,
  OPCIONES_DISCIPLINA,
  OPCIONES_NIVEL_EVENTO,
  esErrorApp,
  mensajeDeError,
} from '../../../core/models';
import { esOrganizador } from '../../../core/utils/evento.utils';
import { IconComponent } from '../../../shared/components/icon/icon';
import { IlustracionComponent } from '../../../shared/components/ilustracion/ilustracion';
import { claseDeporte, iconoDeporte } from '../../../shared/icons/deportes';
import { SelectorUbicacionComponent } from '../../../shared/components/selector-ubicacion/selector-ubicacion';
import { LatLng, latLngDe, puntoDesde } from '../../../core/utils/geo.utils';

const dosDigitos = (n: number) => String(n).padStart(2, '0');
const fechaLocal = (d: Date) => `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
const horaLocal = (d: Date) => `${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;

// Combina la fecha (YYYY-MM-DD) y la hora (HH:mm) del formulario en una fecha local.
export function combinarFechaHora(fecha: string, hora: string): Date | null {
  if (!fecha || !hora) return null;
  const resultado = new Date(`${fecha}T${hora}:00`);
  return Number.isNaN(resultado.getTime()) ? null : resultado;
}

// Un evento puede terminar pasada la medianoche (p. ej. 22:30 → 00:30). Si la hora de fin es
// anterior a la de inicio y la duración resultante no supera este máximo, termina al día siguiente.
export const DURACION_MAX_NOCTURNA_MS = 6 * 60 * 60 * 1000;

export function calcularFin(fecha: string, horaInicio: string, horaFin: string): Date | null {
  const inicio = combinarFechaHora(fecha, horaInicio);
  const fin = combinarFechaHora(fecha, horaFin);
  if (!inicio || !fin || fin.getTime() > inicio.getTime()) return fin;
  const finDiaSiguiente = new Date(fin);
  finDiaSiguiente.setDate(finDiaSiguiente.getDate() + 1);
  return finDiaSiguiente.getTime() - inicio.getTime() <= DURACION_MAX_NOCTURNA_MS ? finDiaSiguiente : fin;
}

export function terminaAlDiaSiguiente(fecha: string, horaInicio: string, horaFin: string): boolean {
  const inicio = combinarFechaHora(fecha, horaInicio);
  const fin = calcularFin(fecha, horaInicio, horaFin);
  return !!inicio && !!fin && fin.getTime() > inicio.getTime() && fin.getDate() !== inicio.getDate();
}

// Validaciones que dependen de varios campos: fechas coherentes y aforo.
export function validarEvento(form: AbstractControl): ValidationErrors | null {
  const { fecha, horaInicio, horaFin, aforoMin, aforoMax } = form.value;
  const errores: ValidationErrors = {};
  const inicio = combinarFechaHora(fecha, horaInicio);
  const fin = calcularFin(fecha, horaInicio, horaFin);

  if (inicio && inicio.getTime() <= Date.now() && !form.get('fecha')?.pristine) errores['fechaPasada'] = true;
  if (inicio && fin && fin.getTime() <= inicio.getTime()) errores['finAntesDeInicio'] = true;
  if (typeof aforoMin === 'number' && typeof aforoMax === 'number' && aforoMax < aforoMin) errores['aforoIncoherente'] = true;

  return Object.keys(errores).length ? errores : null;
}

// Publicar (/eventos/nuevo) y editar (/eventos/:id/editar) comparten este formulario.
@Component({
  selector: 'app-event-publish',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, IlustracionComponent, SelectorUbicacionComponent],
  templateUrl: './event-publish.html',
  styleUrls: ['./event-publish.scss']
})
export class EventPublishComponent {
  private fb = inject(FormBuilder);
  private eventosService = inject(EventosService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private title = inject(Title);

  // Si la ruta trae :id, el formulario está en modo edición
  readonly id = input<string>();
  readonly modoEdicion = computed(() => !!this.id());

  readonly disciplinas = OPCIONES_DISCIPLINA;
  readonly niveles = OPCIONES_NIVEL_EVENTO;
  readonly hoy = fechaLocal(new Date());

  readonly enviando = signal(false);
  readonly cargando = signal(false);
  readonly errorCarga = signal('');
  readonly errorEnvio = signal('');
  readonly inscritosActuales = signal(1);
  // Punto en el mapa (opcional). En edición, quitarlo envía coordenadas: null.
  readonly coordenadas = signal<LatLng | null>(null);
  private teniaCoordenadas = false;

  // Icono y color del deporte elegido (genérico mientras no se elija ninguno)
  iconoDeporteSeleccionado() {
    return iconoDeporte(this.publishForm.controls.disciplina.value);
  }

  claseDeporteSeleccionado() {
    return claseDeporte(this.publishForm.controls.disciplina.value);
  }

  // Texto que el selector de ubicación propone buscar
  sugerenciaUbicacion(): string {
    const { instalacion, zona } = this.publishForm.getRawValue();
    return [instalacion.trim(), zona.trim()].filter(Boolean).join(', ');
  }

  // Aviso bajo la hora de fin cuando el evento acaba pasada la medianoche
  finAlDiaSiguiente(): boolean {
    const { fecha, horaInicio, horaFin } = this.publishForm.getRawValue();
    return terminaAlDiaSiguiente(fecha, horaInicio, horaFin);
  }

  publishForm = this.fb.nonNullable.group(
    {
      titulo: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
      descripcion: ['', [Validators.maxLength(500)]],
      disciplina: ['' as Disciplina | '', Validators.required],
      nivel: ['todos' as NivelEvento, Validators.required],
      instalacion: ['', [Validators.required, Validators.maxLength(100)]],
      zona: ['', [Validators.required, Validators.maxLength(60)]],
      fecha: ['', Validators.required],
      horaInicio: ['', Validators.required],
      horaFin: ['', Validators.required],
      aforoMin: [2, [Validators.required, Validators.min(2), Validators.max(200)]],
      aforoMax: [10, [Validators.required, Validators.min(2), Validators.max(200)]],
    },
    { validators: validarEvento }
  );

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        if (id) this.cargarEvento(id);
        else this.title.setTitle('Publicar evento · Evently');
      });
    });
  }

  // Muestra el error de un campo solo cuando el usuario ya lo ha tocado
  error(campo: string, tipo: string): boolean {
    const control = this.publishForm.get(campo);
    return !!control && control.touched && control.hasError(tipo);
  }

  errorGrupo(tipo: string, ...campos: string[]): boolean {
    return this.publishForm.hasError(tipo) && campos.some((c) => this.publishForm.get(c)?.touched);
  }

  cargarEvento(id: string): void {
    this.cargando.set(true);
    this.errorCarga.set('');
    this.eventosService.obtener(id).subscribe({
      next: ({ evento }) => {
        this.cargando.set(false);
        if (!esOrganizador(evento, this.authService.usuario()?._id)) {
          this.errorCarga.set('Solo el organizador puede editar este evento.');
          return;
        }
        if (evento.estado === 'cancelado' || evento.finalizado) {
          this.errorCarga.set('Este evento ya no se puede editar porque está cancelado o ha terminado.');
          return;
        }
        this.rellenar(evento);
      },
      error: (err) => {
        this.cargando.set(false);
        this.errorCarga.set(mensajeDeError(err, 'No se pudo cargar el evento.'));
      },
    });
  }

  private rellenar(evento: Evento): void {
    const inicio = new Date(evento.fechaInicio);
    const fin = new Date(evento.fechaFin);
    this.inscritosActuales.set(evento.inscritos.length);
    this.coordenadas.set(latLngDe(evento));
    this.teniaCoordenadas = !!this.coordenadas();
    this.title.setTitle(`Editar ${evento.titulo} · Evently`);
    this.publishForm.reset({
      titulo: evento.titulo,
      descripcion: evento.descripcion ?? '',
      disciplina: evento.disciplina,
      nivel: evento.nivel,
      instalacion: evento.ubicacion.instalacion,
      zona: evento.ubicacion.zona,
      fecha: fechaLocal(inicio),
      horaInicio: horaLocal(inicio),
      horaFin: horaLocal(fin),
      aforoMin: evento.aforoMin,
      aforoMax: evento.aforoMax,
    });
    // En edición, el aforo máximo no puede bajar del número de inscritos actual
    this.publishForm.controls.aforoMax.addValidators(Validators.min(Math.max(2, evento.inscritos.length)));
    this.publishForm.controls.aforoMax.updateValueAndValidity();
  }

  onSubmit() {
    // Se marca la fecha como modificada para que se valide que es futura
    this.publishForm.controls.fecha.markAsDirty();
    this.publishForm.updateValueAndValidity();

    if (this.publishForm.invalid) {
      this.publishForm.markAllAsTouched();
      this.enfocarPrimerError();
      return;
    }
    if (this.enviando()) return;

    const v = this.publishForm.getRawValue();
    const punto = this.coordenadas();
    const datos: DatosEvento = {
      titulo: v.titulo.trim(),
      descripcion: v.descripcion.trim(),
      disciplina: v.disciplina as Disciplina,
      nivel: v.nivel,
      ubicacion: {
        instalacion: v.instalacion.trim(),
        zona: v.zona.trim(),
        ...(punto ? { coordenadas: puntoDesde(punto.lat, punto.lng) } : this.teniaCoordenadas ? { coordenadas: null } : {}),
      },
      fechaInicio: combinarFechaHora(v.fecha, v.horaInicio)!.toISOString(),
      fechaFin: calcularFin(v.fecha, v.horaInicio, v.horaFin)!.toISOString(),
      aforoMin: v.aforoMin,
      aforoMax: v.aforoMax,
    };

    this.enviando.set(true);
    this.errorEnvio.set('');
    const id = this.id();
    const peticion = id ? this.eventosService.editar(id, datos) : this.eventosService.crear(datos);

    peticion.subscribe({
      next: ({ evento }) => {
        this.enviando.set(false);
        this.toast.exito(id ? 'Cambios guardados.' : '¡Evento publicado! Ya aparece en el tablón.');
        this.router.navigate(['/eventos', evento._id]);
      },
      error: (err) => {
        this.enviando.set(false);
        if (esErrorApp(err) && err.detalles) this.marcarErroresServidor(err.detalles);
        this.errorEnvio.set(mensajeDeError(err, 'No se pudo guardar el evento.'));
      },
    });
  }

  // Traduce los campos del backend (p. ej. "ubicacion.zona" o "fechaInicio") a los del formulario
  private marcarErroresServidor(detalles: Record<string, string>): void {
    const equivalencias: Record<string, string> = {
      'ubicacion.instalacion': 'instalacion',
      'ubicacion.zona': 'zona',
      'ubicacion.coordenadas': 'instalacion',
      ubicacion: 'instalacion',
      fechaInicio: 'fecha',
      fechaFin: 'horaFin',
    };
    for (const [campo, mensaje] of Object.entries(detalles)) {
      const control = this.publishForm.get(equivalencias[campo] ?? campo);
      if (control) {
        control.setErrors({ servidor: mensaje });
        control.markAsTouched();
      }
    }
  }

  private enfocarPrimerError(): void {
    setTimeout(() => {
      const primero = document.querySelector<HTMLElement>('form [aria-invalid="true"]');
      primero?.focus();
    });
  }
}
