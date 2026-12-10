import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import * as L from 'leaflet';
import { vi } from 'vitest';
import { MapaComponent, MarcadorMapa } from './mapa';
import { crearPopupEvento, marcadoresDeEventos, textoPlazas } from './popup-evento';
import { htmlGrupo, htmlMarcador } from './marcadores';
import { LatLng } from '../../../core/utils/geo.utils';
import { eventoDePrueba, inscritos } from '../../../../testing/datos-prueba';

@Component({
  imports: [MapaComponent],
  template: `<app-mapa [marcadores]="marcadores()" [agrupar]="agrupar()" [editable]="editable()" etiqueta="Mapa de prueba" (posicion)="posiciones.push($event)" />`,
})
class Anfitrion {
  marcadores = signal<MarcadorMapa[]>([]);
  agrupar = signal(false);
  editable = signal(false);
  posiciones: LatLng[] = [];
}

const marcador = (cambios: Partial<MarcadorMapa> = {}): MarcadorMapa => ({
  id: 'm1',
  lat: 28.4927,
  lng: -16.3306,
  disciplina: 'baloncesto',
  titulo: 'Pabellón Juan Ríos Tejera, La Laguna',
  ...cambios,
});

const conCoordenadas = (id: string, lat: number, lng: number) =>
  eventoDePrueba({ _id: id, titulo: `Evento ${id}`, ubicacion: { instalacion: 'Pabellón', zona: 'La Laguna', coordenadas: { type: 'Point', coordinates: [lng, lat] } } });

describe('MapaComponent', () => {
  let fixture: ComponentFixture<Anfitrion>;

  async function crear(configurar: (a: Anfitrion) => void = () => {}) {
    await TestBed.configureTestingModule({ imports: [Anfitrion], providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Anfitrion);
    configurar(fixture.componentInstance);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const mapa = () => fixture.debugElement.children[0].componentInstance as MapaComponent;
  const raiz = () => fixture.nativeElement as HTMLElement;

  it('crea un mapa de Leaflet con región accesible, controles en español y atribución de OpenStreetMap', async () => {
    await crear();
    const contenedor = raiz().querySelector('.mapa')!;
    expect(contenedor.classList).toContain('leaflet-container');
    expect(contenedor.getAttribute('role')).toBe('region');
    expect(contenedor.getAttribute('aria-label')).toBe('Mapa de prueba');
    expect(raiz().querySelector('.leaflet-control-zoom-in')?.getAttribute('title')).toBe('Acercar');
    expect(raiz().querySelector('.leaflet-control-zoom-out')?.getAttribute('title')).toBe('Alejar');
    expect(raiz().querySelector('.leaflet-control-attribution')?.textContent).toContain('OpenStreetMap');
  });

  it('sin marcadores se centra en Tenerife', async () => {
    await crear();
    const centro = mapa().instancia!.getCenter();
    expect(centro.lat).toBeCloseTo(28.47, 1);
    expect(centro.lng).toBeCloseTo(-16.29, 1);
  });

  it('pinta un marcador SVG propio por deporte, con nombre accesible y sin el icono por defecto de Leaflet', async () => {
    await crear((a) => a.marcadores.set([marcador(), marcador({ id: 'm2', lat: 28.4569, lng: -16.2684, disciplina: 'padel', titulo: 'Pancho Camurria' })]));
    const iconos = raiz().querySelectorAll<HTMLElement>('.leaflet-marker-icon');
    expect(iconos).toHaveLength(2);
    expect(raiz().querySelector('img.leaflet-marker-icon')).toBeNull();
    expect(iconos[0].querySelector('.marcador-mapa.deporte--baloncesto svg')).not.toBeNull();
    expect(iconos[1].querySelector('.deporte--padel')).not.toBeNull();
    expect(iconos[0].getAttribute('aria-label')).toBe('Pabellón Juan Ríos Tejera, La Laguna');
    expect(iconos[0].getAttribute('tabindex')).toBe('0');
  });

  it('con un solo marcador centra el mapa en él', async () => {
    await crear((a) => a.marcadores.set([marcador()]));
    const centro = mapa().instancia!.getCenter();
    expect(centro.lat).toBeCloseTo(28.4927, 3);
    expect(centro.lng).toBeCloseTo(-16.3306, 3);
  });

  it('al cambiar los marcadores se sustituyen los anteriores', async () => {
    await crear((a) => a.marcadores.set([marcador(), marcador({ id: 'm2', lat: 28.46, lng: -16.27 })]));
    fixture.componentInstance.marcadores.set([marcador({ id: 'm3' })]);
    fixture.detectChanges();
    expect(raiz().querySelectorAll('.leaflet-marker-icon')).toHaveLength(1);
  });

  it('con agrupar usa un grupo de markercluster', async () => {
    await crear((a) => {
      a.agrupar.set(true);
      a.marcadores.set([marcador(), marcador({ id: 'm2' }), marcador({ id: 'm3' })]);
    });
    let grupo: L.MarkerClusterGroup | null = null;
    mapa().instancia!.eachLayer((capa) => {
      if (capa instanceof L.MarkerClusterGroup) grupo = capa;
    });
    expect(grupo).not.toBeNull();
    expect(grupo!.getLayers()).toHaveLength(3);
  });

  it('en modo editable, un clic en el mapa emite la posición redondeada', async () => {
    await crear((a) => a.editable.set(true));
    mapa().instancia!.fire('click', { latlng: L.latLng(28.123456789, -16.987654321) });
    expect(fixture.componentInstance.posiciones).toEqual([{ lat: 28.123457, lng: -16.987654 }]);
  });

  it('en modo editable el marcador se puede arrastrar y al soltarlo emite la posición', async () => {
    await crear((a) => {
      a.editable.set(true);
      a.marcadores.set([marcador()]);
    });
    let pin: L.Marker | null = null;
    mapa().instancia!.eachLayer((capa) => {
      if (capa instanceof L.Marker) pin = capa;
    });
    expect(pin!.options.draggable).toBe(true);
    pin!.setLatLng([28.5, -16.2]);
    pin!.fire('dragend');
    expect(fixture.componentInstance.posiciones).toEqual([{ lat: 28.5, lng: -16.2 }]);
  });

  it('fuera del modo editable, un clic no emite nada', async () => {
    await crear();
    mapa().instancia!.fire('click', { latlng: L.latLng(28, -16) });
    expect(fixture.componentInstance.posiciones).toEqual([]);
  });

  it('los enlaces del popup navegan dentro de la aplicación y el botón de cierre está en español', async () => {
    const evento = conCoordenadas('ev1', 28.49, -16.33);
    await crear((a) => a.marcadores.set(marcadoresDeEventos([evento])));
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    let pin: L.Marker | null = null;
    mapa().instancia!.eachLayer((capa) => {
      if (capa instanceof L.Marker) pin = capa;
    });
    pin!.openPopup();
    const enlace = raiz().querySelector<HTMLAnchorElement>('.popup-evento__enlace')!;
    expect(enlace.getAttribute('href')).toBe('/eventos/ev1');
    expect(raiz().querySelector('.leaflet-popup-close-button')?.getAttribute('aria-label')).toBe('Cerrar');
    enlace.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    expect(navegar).toHaveBeenCalledWith('/eventos/ev1');
  });
});

describe('Marcadores y popups de eventos', () => {
  it('marcadoresDeEventos ignora los eventos sin coordenadas', () => {
    const lista = marcadoresDeEventos([conCoordenadas('a', 28.4, -16.3), eventoDePrueba({ _id: 'b' })]);
    expect(lista.map((m) => m.id)).toEqual(['a']);
    expect(lista[0]).toMatchObject({ lat: 28.4, lng: -16.3, disciplina: 'futbol' });
    expect(lista[0].titulo).toContain('Pabellón, La Laguna');
  });

  it('el popup muestra título, fecha, plazas y enlace, y nunca interpreta HTML del título', () => {
    const evento = eventoDePrueba({ _id: 'x1', titulo: '<img src=x onerror="alert(1)">Partido' });
    const popup = crearPopupEvento(evento);
    expect(popup.querySelector('img')).toBeNull();
    expect(popup.querySelector('.popup-evento__titulo')!.textContent).toBe('<img src=x onerror="alert(1)">Partido');
    expect(popup.textContent).toContain('Quedan 3 plazas libres');
    expect(popup.querySelector('a')!.getAttribute('href')).toBe('/eventos/x1');
  });

  it('textoPlazas distingue completo, una plaza y varias', () => {
    expect(textoPlazas(eventoDePrueba({ aforoMax: 2, inscritos: inscritos(2) }))).toBe('Completo: no quedan plazas');
    expect(textoPlazas(eventoDePrueba({ aforoMax: 2, inscritos: inscritos(1) }))).toBe('Queda 1 plaza libre');
  });

  it('el HTML del pin solo usa la clase de un deporte conocido', () => {
    expect(htmlMarcador('padel')).toContain('deporte--padel');
    expect(htmlMarcador('"><script>')).toContain('deporte--generico');
    expect(htmlMarcador('"><script>')).not.toContain('<script>');
  });

  it('el grupo incluye un texto completo para lectores de pantalla', () => {
    expect(htmlGrupo(7)).toContain('7 eventos en esta zona');
  });
});
