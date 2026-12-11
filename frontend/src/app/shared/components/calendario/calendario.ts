import { Component, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { EventoCalendario } from '../../../core/models/calendario.model';
import {
  DiaCuadricula,
  MesAnio,
  agruparPorDia,
  claveDia,
  cuadriculaMes,
  diaSemanaLunes,
  enSemanas,
  fechaLarga,
  horaLocal,
  mesDe,
  mismoDiaEnMes,
  mismoMes,
  nombreMes,
  sumarDias,
  sumarMeses,
} from '../../../core/utils/calendario.utils';
import { claseDeporte } from '../../icons/deportes';
import { IconComponent } from '../icon/icon';
import { CalendarioDiaComponent } from './calendario-dia';

// Eventos visibles dentro de cada día; el resto se resume en «+N más».
export const MAX_EVENTOS_DIA = 2;

// Cabecera de la cuadrícula: letra visible y nombre completo para lectores de pantalla
export const DIAS_SEMANA = [
  { letra: 'L', nombre: 'lunes' },
  { letra: 'M', nombre: 'martes' },
  { letra: 'X', nombre: 'miércoles' },
  { letra: 'J', nombre: 'jueves' },
  { letra: 'V', nombre: 'viernes' },
  { letra: 'S', nombre: 'sábado' },
  { letra: 'D', nombre: 'domingo' },
];

// Calendario mensual propio (sin librerías): cuadrícula de lunes a domingo con los días de relleno
// atenuados, navegación por meses y por teclado, y detalle del día elegido.
// Teclado (patrón «grid» de WAI-ARIA): flechas ±1 día / ±1 semana, Inicio/Fin de la semana,
// RePág/AvPág mes anterior/siguiente, Enter o Espacio para ver el detalle del día.
@Component({
  selector: 'app-calendar',
  imports: [IconComponent, CalendarioDiaComponent],
  templateUrl: './calendario.html',
  styleUrl: './calendario.scss',
})
export class CalendarComponent {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly mes = input.required<MesAnio>();
  readonly eventos = input<EventoCalendario[]>([]);
  readonly cargando = input(false);
  // Fecha de «hoy» (se puede fijar en los tests)
  readonly hoy = input<Date>(new Date());
  readonly mesCambiado = output<MesAnio>();

  readonly diasSemana = DIAS_SEMANA;
  readonly maxEventos = MAX_EVENTOS_DIA;

  // Día con el foco (tabindex=0: un solo punto de tabulación en la cuadrícula) y día seleccionado
  readonly activo = signal('');
  readonly seleccionado = signal<string | null>(null);

  readonly titulo = computed(() => nombreMes(this.mes()));
  readonly dias = computed(() => cuadriculaMes(this.mes(), this.hoy()));
  readonly semanas = computed(() => enSemanas(this.dias()));
  readonly porDia = computed(() => agruparPorDia(this.eventos()));
  readonly esMesActual = computed(() => mismoMes(this.mes(), mesDe(this.hoy())));

  readonly eventosDelMes = computed(() =>
    this.dias()
      .filter((d) => d.delMes)
      .reduce((total, d) => total + (this.porDia().get(d.clave)?.length ?? 0), 0)
  );

  // Texto que se anuncia (aria-live) al cambiar de mes o al terminar de cargar
  readonly anuncio = computed(() => {
    if (this.cargando()) return `${this.titulo()}. Cargando eventos…`;
    const n = this.eventosDelMes();
    return `${this.titulo()}. ${n === 0 ? 'No tienes eventos este mes' : n === 1 ? '1 evento este mes' : `${n} eventos este mes`}.`;
  });

  readonly detalle = computed(() => {
    const clave = this.seleccionado();
    const dia = clave ? this.dias().find((d) => d.clave === clave) : undefined;
    return dia ? { fecha: dia.fecha, eventos: this.porDia().get(dia.clave) ?? [] } : null;
  });

  constructor() {
    // Al cambiar de mes: el foco va al día que ya estaba elegido si sigue visible, si no a hoy (si
    // está en el mes) o al día 1. Hoy queda seleccionado al abrir el mes actual.
    effect(() => {
      const dias = this.dias();
      const mes = this.mes();
      untracked(() => {
        const visible = (clave: string | null) => !!clave && dias.some((d) => d.clave === clave && d.delMes);
        const hoy = dias.find((d) => d.esHoy && d.delMes)?.clave ?? null;
        const primero = dias.find((d) => d.delMes)!.clave;
        if (!visible(this.activo())) this.activo.set(hoy ?? primero);
        if (!visible(this.seleccionado())) this.seleccionado.set(hoy && mismoMes(mes, mesDe(this.hoy())) ? hoy : null);
      });
    });
  }

  eventosDe(dia: DiaCuadricula): EventoCalendario[] {
    return this.porDia().get(dia.clave) ?? [];
  }

  etiqueta(dia: DiaCuadricula): string {
    const n = this.eventosDe(dia).length;
    const eventos = n === 0 ? 'sin eventos' : n === 1 ? '1 evento' : `${n} eventos`;
    return `${fechaLarga(dia.fecha)}${dia.esHoy ? ', hoy' : ''}, ${eventos}`;
  }

  hora(iso: string): string {
    return horaLocal(iso);
  }

  claseDeporte(disciplina: string): string {
    return claseDeporte(disciplina);
  }

  anterior(): void {
    this.cambiarMes(sumarMeses(this.mes(), -1));
  }

  siguiente(): void {
    this.cambiarMes(sumarMeses(this.mes(), 1));
  }

  irAHoy(): void {
    const hoy = this.hoy();
    this.activo.set(claveDia(hoy));
    this.seleccionado.set(claveDia(hoy));
    this.cambiarMes(mesDe(hoy));
  }

  seleccionar(dia: DiaCuadricula): void {
    this.activo.set(dia.clave);
    this.seleccionado.set(dia.clave);
    // Un día de relleno lleva a su mes
    if (!dia.delMes) this.cambiarMes(mesDe(dia.fecha));
  }

  alPulsarTecla(evento: KeyboardEvent, dia: DiaCuadricula): void {
    let destino: Date;
    switch (evento.key) {
      case 'ArrowLeft':
        destino = sumarDias(dia.fecha, -1);
        break;
      case 'ArrowRight':
        destino = sumarDias(dia.fecha, 1);
        break;
      case 'ArrowUp':
        destino = sumarDias(dia.fecha, -7);
        break;
      case 'ArrowDown':
        destino = sumarDias(dia.fecha, 7);
        break;
      case 'Home':
        destino = sumarDias(dia.fecha, -diaSemanaLunes(dia.fecha));
        break;
      case 'End':
        destino = sumarDias(dia.fecha, 6 - diaSemanaLunes(dia.fecha));
        break;
      case 'PageUp':
        destino = mismoDiaEnMes(dia.fecha, -1);
        break;
      case 'PageDown':
        destino = mismoDiaEnMes(dia.fecha, 1);
        break;
      case 'Enter':
      case ' ':
        evento.preventDefault();
        this.seleccionar(dia);
        return;
      default:
        return;
    }
    evento.preventDefault();
    this.moverFoco(destino, evento.key === 'PageUp' || evento.key === 'PageDown');
  }

  private moverFoco(fecha: Date, cambiarDeMes: boolean): void {
    const clave = claveDia(fecha);
    this.activo.set(clave);
    const visible = this.dias().some((d) => d.clave === clave);
    if (cambiarDeMes || !visible) this.cambiarMes(mesDe(fecha));
    // Tras pintar la cuadrícula (puede ser la del mes nuevo) se enfoca la celda
    setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-dia="${clave}"]`)?.focus());
  }

  private cambiarMes(destino: MesAnio): void {
    if (!mismoMes(destino, this.mes())) this.mesCambiado.emit(destino);
  }
}
