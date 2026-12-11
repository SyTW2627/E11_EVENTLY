import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ESPERA_BUSQUEDA_MS, SelectorUbicacionComponent } from './selector-ubicacion';
import { GeocodificacionService } from '../../../core/services/geocodificacion';
import { LatLng } from '../../../core/utils/geo.utils';

@Component({
  imports: [SelectorUbicacionComponent],
  template: `<app-selector-ubicacion [valor]="valor()" sugerencia="Pabellón Juan Ríos Tejera, La Laguna" disciplina="padel" (valorCambio)="cambios.push($event); valor.set($event)" />`,
})
class Anfitrion {
  valor = signal<LatLng | null>(null);
  cambios: (LatLng | null)[] = [];
}

describe('SelectorUbicacionComponent', () => {
  let fixture: ComponentFixture<Anfitrion>;
  let buscar: ReturnType<typeof vi.fn>;

  const RESULTADOS = [{ nombre: 'Pabellón Juan Ríos Tejera, Calle Leopoldo de la Rosa, La Laguna', lat: 28.4926902, lng: -16.3306102 }];

  async function crear() {
    await TestBed.configureTestingModule({
      imports: [Anfitrion],
      providers: [provideRouter([]), { provide: GeocodificacionService, useValue: { buscar } }],
    }).compileComponents();
    fixture = TestBed.createComponent(Anfitrion);
    fixture.detectChanges();
  }

  const raiz = () => fixture.nativeElement as HTMLElement;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(`#${id}`)!;
  const escribir = (id: string, texto: string, evento = 'input') => {
    campo(id).value = texto;
    campo(id).dispatchEvent(new Event(evento));
    fixture.detectChanges();
  };
  const estado = () => raiz().querySelector('#ubicacion-estado')!.textContent!.trim();

  beforeEach(() => {
    buscar = vi.fn().mockReturnValue(of(RESULTADOS));
  });

  afterEach(() => vi.useRealTimers());

  it('busca con debounce: una sola petición tras dejar de escribir', async () => {
    vi.useFakeTimers();
    await crear();
    escribir('buscar-direccion', 'Pab');
    escribir('buscar-direccion', 'Pabellón');
    escribir('buscar-direccion', 'Pabellón Juan');
    vi.advanceTimersByTime(ESPERA_BUSQUEDA_MS - 50);
    expect(buscar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60);
    fixture.detectChanges();
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(buscar).toHaveBeenCalledWith('Pabellón Juan');
    expect(estado()).toBe('1 resultado. Elige uno para colocar el pin.');
  });

  it('tras buscar con Enter y elegir un resultado, el debounce pendiente no vuelve a abrir la lista', async () => {
    vi.useFakeTimers();
    await crear();
    escribir('buscar-direccion', 'Juan Ríos');
    campo('buscar-direccion').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    fixture.detectChanges();
    raiz().querySelector<HTMLButtonElement>('.selector-ubicacion__resultado')!.click();
    vi.advanceTimersByTime(ESPERA_BUSQUEDA_MS * 2);
    fixture.detectChanges();
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(raiz().querySelector('.selector-ubicacion__resultado')).toBeNull();
  });

  it('no busca con menos de 3 caracteres', async () => {
    vi.useFakeTimers();
    await crear();
    escribir('buscar-direccion', 'ab');
    vi.advanceTimersByTime(ESPERA_BUSQUEDA_MS * 2);
    expect(buscar).not.toHaveBeenCalled();
  });

  it('Enter busca al momento sin enviar el formulario', async () => {
    await crear();
    escribir('buscar-direccion', 'Teresitas');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    campo('buscar-direccion').dispatchEvent(enter);
    fixture.detectChanges();
    expect(enter.defaultPrevented).toBe(true);
    expect(buscar).toHaveBeenCalledWith('Teresitas');
  });

  it('al elegir un resultado emite sus coordenadas, rellena latitud y longitud y anuncia el lugar', async () => {
    await crear();
    escribir('buscar-direccion', 'Juan Ríos');
    raiz().querySelector<HTMLButtonElement>('.selector-ubicacion__boton-buscar, .selector-ubicacion__busqueda .btn')!.click();
    fixture.detectChanges();
    raiz().querySelector<HTMLButtonElement>('.selector-ubicacion__resultado')!.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.cambios).toEqual([{ lat: 28.49269, lng: -16.33061 }]);
    expect(campo('latitud').value).toBe('28.49269');
    expect(campo('longitud').value).toBe('-16.33061');
    expect(estado()).toContain('Pin colocado en Pabellón Juan Ríos Tejera');
    expect(raiz().querySelectorAll('.leaflet-marker-icon')).toHaveLength(1);
  });

  it('la sugerencia busca la instalación y la zona del formulario', async () => {
    await crear();
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.includes('Buscar «'))!.click();
    expect(buscar).toHaveBeenCalledWith('Pabellón Juan Ríos Tejera, La Laguna');
  });

  it('si la búsqueda falla muestra el error y el pin se puede colocar igualmente en el mapa', async () => {
    buscar.mockReturnValue(throwError(() => ({ status: 502, mensaje: 'El buscador de direcciones ha fallado. Coloca el pin en el mapa a mano.' })));
    await crear();
    escribir('buscar-direccion', 'Tacoronte');
    raiz().querySelector<HTMLButtonElement>('.selector-ubicacion__busqueda .btn')!.click();
    fixture.detectChanges();
    expect(estado()).toBe('El buscador de direcciones ha fallado. Coloca el pin en el mapa a mano.');
    const selector = fixture.debugElement.children[0].componentInstance as SelectorUbicacionComponent;
    selector.fijar({ lat: 28.48, lng: -16.41 });
    fixture.detectChanges();
    expect(fixture.componentInstance.cambios).toEqual([{ lat: 28.48, lng: -16.41 }]);
  });

  it('sin resultados lo indica', async () => {
    buscar.mockReturnValue(of([]));
    await crear();
    escribir('buscar-direccion', 'zzzzzz');
    raiz().querySelector<HTMLButtonElement>('.selector-ubicacion__busqueda .btn')!.click();
    fixture.detectChanges();
    expect(estado()).toContain('No hemos encontrado ese lugar');
  });

  it('acepta latitud y longitud escritas a mano (con coma decimal) y avisa si están fuera de rango', async () => {
    await crear();
    escribir('latitud', '28,4569', 'input');
    escribir('longitud', '-16.2684', 'input');
    campo('longitud').dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.componentInstance.cambios).toEqual([{ lat: 28.4569, lng: -16.2684 }]);

    escribir('latitud', '95', 'input');
    campo('latitud').dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(raiz().querySelector('#coordenadas-error')!.textContent).toContain('entre -90 y 90');
    expect(campo('latitud').getAttribute('aria-invalid')).toBe('true');
    expect(fixture.componentInstance.cambios).toHaveLength(1);
  });

  it('«Quitar la ubicación del mapa» emite null', async () => {
    await crear();
    fixture.componentInstance.valor.set({ lat: 28.4, lng: -16.3 });
    fixture.detectChanges();
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.includes('Quitar la ubicación'))!.click();
    expect(fixture.componentInstance.cambios).toEqual([null]);
  });
});
