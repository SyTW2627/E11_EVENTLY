import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CalendarComponent } from './calendario';
import { EventoCalendario } from '../../../core/models/calendario.model';
import { MesAnio } from '../../../core/utils/calendario.utils';

const HOY = new Date(2026, 11, 10, 12);

const evento = (id: string, dia: Date, cambios: Partial<EventoCalendario> = {}): EventoCalendario => ({
  _id: id,
  titulo: `Evento ${id}`,
  disciplina: 'padel',
  ubicacion: { instalacion: 'Club de Pádel', zona: 'La Laguna' },
  fechaInicio: dia.toISOString(),
  fechaFin: new Date(dia.getTime() + 3_600_000).toISOString(),
  finalizado: false,
  rol: 'inscrito',
  ...cambios,
});

@Component({
  imports: [CalendarComponent],
  template: `<app-calendar [mes]="mes()" [eventos]="eventos()" [hoy]="hoy" (mesCambiado)="cambios.push($event); mes.set($event)" />`,
})
class Anfitrion {
  mes = signal<MesAnio>({ anio: 2026, mes: 11 });
  eventos = signal<EventoCalendario[]>([]);
  hoy = HOY;
  cambios: MesAnio[] = [];
}

describe('CalendarComponent', () => {
  let fixture: ComponentFixture<Anfitrion>;

  async function crear(eventos: EventoCalendario[] = []) {
    await TestBed.configureTestingModule({ imports: [Anfitrion], providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Anfitrion);
    fixture.componentInstance.eventos.set(eventos);
    fixture.detectChanges();
  }

  const raiz = () => fixture.nativeElement as HTMLElement;
  const celda = (clave: string) => raiz().querySelector<HTMLElement>(`[data-dia="${clave}"]`)!;
  const tecla = (clave: string, key: string) => {
    const ev = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true });
    celda(clave).dispatchEvent(ev);
    fixture.detectChanges();
    return ev;
  };
  const nombre = (clave: string) => celda(clave).querySelector('.sr-only')!.textContent;
  const activa = () => raiz().querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')!.dataset['dia'];
  const boton = (nombre: string) =>
    Array.from(raiz().querySelectorAll<HTMLButtonElement>('button')).find((b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === nombre)!;

  it('pinta el mes con semanas de lunes a domingo, días de relleno atenuados y hoy resaltado', async () => {
    await crear();
    expect(raiz().querySelector('h3')!.textContent).toBe('Diciembre de 2026');
    const grid = raiz().querySelector('[role="grid"]')!;
    expect(grid.getAttribute('aria-labelledby')).toBe('calendario-titulo');
    expect(grid.querySelectorAll('[role="row"]')).toHaveLength(6); // cabecera + 5 semanas
    expect(grid.querySelectorAll('[role="columnheader"]')[0].textContent).toContain('lunes');
    const celdas = grid.querySelectorAll('[role="gridcell"]');
    expect(celdas).toHaveLength(35);
    expect(celdas[0].getAttribute('data-dia')).toBe('2026-11-30');
    expect(celdas[0].classList).toContain('calendario__celda--fuera');
    expect(celda('2026-12-10').getAttribute('aria-current')).toBe('date');
    expect(nombre('2026-12-10')).toBe('jueves, 10 de diciembre de 2026, hoy, sin eventos');
    // Un único punto de tabulación: hoy
    expect(raiz().querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1);
    expect(activa()).toBe('2026-12-10');
  });

  it('coloca cada evento en su día con dos estilos distintos y resume los que no caben', async () => {
    const dia15 = new Date(2026, 11, 15, 18);
    await crear([
      evento('a', dia15, { rol: 'organizador', titulo: 'Organizo' }),
      evento('b', new Date(2026, 11, 15, 9)),
      evento('c', new Date(2026, 11, 15, 21)),
      evento('d', new Date(2026, 11, 20, 0, 30)),
    ]);
    const quince = celda('2026-12-15');
    expect(nombre('2026-12-15')).toBe('martes, 15 de diciembre de 2026, 3 eventos');
    const etiquetas = quince.querySelectorAll('.calendario__evento');
    expect(etiquetas).toHaveLength(2);
    // Ordenados por hora: primero el de las 09:00 (inscrito), después el de las 18:00 (organizador)
    expect(etiquetas[0].classList).toContain('calendario__evento--inscrito');
    expect(etiquetas[0].textContent).toContain('09:00');
    expect(etiquetas[1].classList).toContain('calendario__evento--organizador');
    expect(quince.querySelector('.calendario__mas')!.textContent).toBe('+1 más');
    expect(celda('2026-12-20').textContent).toContain('00:30');
    expect(raiz().textContent).toContain('Organizas');
    expect(raiz().textContent).toContain('Te has apuntado');
  });

  it('clic en un día muestra su detalle con hora, lugar, rol y enlace a la ficha', async () => {
    await crear([evento('a', new Date(2026, 11, 15, 18), { rol: 'organizador', titulo: 'Pádel nocturno' })]);
    celda('2026-12-15').click();
    fixture.detectChanges();
    expect(celda('2026-12-15').getAttribute('aria-selected')).toBe('true');
    const detalle = raiz().querySelector('app-calendario-dia')!;
    expect(detalle.querySelector('h4')!.textContent).toBe('martes, 15 de diciembre de 2026');
    expect(detalle.textContent).toContain('18:00');
    expect(detalle.textContent).toContain('Club de Pádel, La Laguna');
    expect(detalle.textContent).toContain('Organizas');
    expect(detalle.querySelector('a')!.getAttribute('href')).toBe('/eventos/a');
  });

  it('un día sin eventos lo indica en el detalle', async () => {
    await crear();
    celda('2026-12-02').click();
    fixture.detectChanges();
    expect(raiz().querySelector('app-calendario-dia')!.textContent).toContain('No tienes eventos este día.');
  });

  it('flechas, Inicio y Fin mueven el foco itinerante; Enter selecciona', async () => {
    await crear();
    expect(tecla('2026-12-10', 'ArrowRight').defaultPrevented).toBe(true);
    expect(activa()).toBe('2026-12-11');
    tecla('2026-12-11', 'ArrowDown');
    expect(activa()).toBe('2026-12-18');
    tecla('2026-12-18', 'Home');
    expect(activa()).toBe('2026-12-14');
    tecla('2026-12-14', 'End');
    expect(activa()).toBe('2026-12-20');
    tecla('2026-12-20', 'ArrowUp');
    expect(activa()).toBe('2026-12-13');
    tecla('2026-12-13', 'Enter');
    expect(celda('2026-12-13').getAttribute('aria-selected')).toBe('true');
    expect(fixture.componentInstance.cambios).toEqual([]);
  });

  it('moverse a un día de relleno visible no cambia de mes; salir de la cuadrícula sí', async () => {
    await crear();
    tecla('2026-12-10', 'Home'); // lunes 7
    tecla('2026-12-07', 'ArrowUp'); // 30 nov, visible
    expect(activa()).toBe('2026-11-30');
    expect(fixture.componentInstance.cambios).toEqual([]);
    tecla('2026-11-30', 'ArrowUp'); // 23 nov, fuera de la cuadrícula
    expect(fixture.componentInstance.cambios).toEqual([{ anio: 2026, mes: 10 }]);
    expect(raiz().querySelector('h3')!.textContent).toBe('Noviembre de 2026');
    expect(activa()).toBe('2026-11-23');
  });

  it('AvPág y RePág cambian de mes conservando el día (ajustado a fin de mes) y cruzan de año', async () => {
    await crear();
    tecla('2026-12-10', 'PageDown');
    expect(fixture.componentInstance.cambios.at(-1)).toEqual({ anio: 2027, mes: 0 });
    expect(activa()).toBe('2027-01-10');
    fixture.componentInstance.mes.set({ anio: 2027, mes: 0 });
    fixture.detectChanges();
    tecla('2027-01-10', 'End'); // domingo 10 → sigue siendo 10
    tecla('2027-01-10', 'ArrowDown');
    tecla('2027-01-17', 'ArrowDown');
    tecla('2027-01-24', 'ArrowDown'); // 31 de enero
    tecla('2027-01-31', 'PageDown'); // 28 de febrero de 2027
    expect(activa()).toBe('2027-02-28');
    tecla('2027-02-28', 'PageUp');
    expect(fixture.componentInstance.cambios.at(-1)).toEqual({ anio: 2027, mes: 0 });
  });

  it('los botones Mes anterior, Mes siguiente y Hoy cambian de mes y se anuncia el mes', async () => {
    await crear();
    boton('Mes siguiente').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.cambios).toEqual([{ anio: 2027, mes: 0 }]);
    expect(raiz().querySelector('[aria-live="polite"]')!.textContent).toContain('Enero de 2027. No tienes eventos este mes.');
    boton('Mes anterior').click();
    fixture.detectChanges();
    boton('Mes anterior').click();
    fixture.detectChanges();
    expect(raiz().querySelector('h3')!.textContent).toBe('Noviembre de 2026');
    boton('Hoy').click();
    fixture.detectChanges();
    expect(raiz().querySelector('h3')!.textContent).toBe('Diciembre de 2026');
    expect(celda('2026-12-10').getAttribute('aria-selected')).toBe('true');
  });

  it('clic en un día de relleno lleva a su mes', async () => {
    await crear();
    celda('2027-01-02').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.cambios).toEqual([{ anio: 2027, mes: 0 }]);
    expect(celda('2027-01-02').getAttribute('aria-selected')).toBe('true');
  });
});
