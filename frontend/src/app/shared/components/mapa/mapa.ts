import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
// Importación por defecto: es el objeto real de Leaflet (module.exports), el mismo que amplía el plugin
// de agrupación. Con «import * as L» el empaquetador puede dar una copia del espacio de nombres sin
// markerClusterGroup, según el orden en que evalúe los módulos.
import L from 'leaflet';
import 'leaflet.markercluster';
import { CENTRO_TENERIFE, LatLng, ZOOM_CALLE, ZOOM_ISLA, redondear } from '../../../core/utils/geo.utils';
import { ANCLA_MARCADOR, ANCLA_POPUP, TAMANO_MARCADOR, htmlGrupo, htmlMarcador } from './marcadores';

// Teselas de OpenStreetMap: gratuitas, sin API key. Su política exige mostrar la atribución.
export const URL_TESELAS = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const ATRIBUCION_OSM =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">Colaboradores de OpenStreetMap</a>';

// A partir de este zoom se considera que el usuario está afinando la posición del pin
const ZOOM_AJUSTE = 14;

export interface MarcadorMapa {
  id: string;
  lat: number;
  lng: number;
  disciplina: string;
  // Nombre accesible del marcador (lo leen los lectores de pantalla y aparece al pasar el ratón)
  titulo: string;
  // Contenido del popup. Se construye con nodos DOM y textContent, nunca con innerHTML.
  popup?: () => HTMLElement;
}

// Mapa de Leaflet reutilizable: tablón (varios eventos, agrupados), ficha (un evento) y formulario
// (pin editable con clic o arrastrando). Centro por defecto: Tenerife.
@Component({
  selector: 'app-mapa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #contenedor class="mapa mapa--{{ tamano() }}" role="region" [attr.aria-label]="etiqueta()"></div>`,
  styles: `:host { display: block; }`,
})
export class MapaComponent implements AfterViewInit, OnDestroy {
  private router = inject(Router);
  private contenedor = viewChild.required<ElementRef<HTMLElement>>('contenedor');

  readonly marcadores = input<MarcadorMapa[]>([]);
  readonly etiqueta = input.required<string>();
  // Agrupa los marcadores cercanos (tablón con muchos eventos)
  readonly agrupar = input(false);
  // Permite colocar el pin con un clic y arrastrarlo (formulario de publicar/editar)
  readonly editable = input(false);
  // Zoom cuando solo hay un marcador
  readonly zoom = input(ZOOM_CALLE);
  // Altura: normal (formulario), ficha o grande (tablón)
  readonly tamano = input<'normal' | 'ficha' | 'grande'>('normal');

  readonly posicion = output<LatLng>();

  private mapa: L.Map | null = null;
  private capa: L.LayerGroup | null = null;
  private observador: ResizeObserver | null = null;
  private pintadoInicial = true;

  constructor() {
    effect(() => {
      const lista = this.marcadores();
      untracked(() => this.pintar(lista));
    });
  }

  // Acceso a la instancia de Leaflet (lo usan los tests)
  get instancia(): L.Map | null {
    return this.mapa;
  }

  ngAfterViewInit(): void {
    const elemento = this.contenedor().nativeElement;
    const mapa = L.map(elemento, {
      center: [CENTRO_TENERIFE.lat, CENTRO_TENERIFE.lng],
      zoom: ZOOM_ISLA,
      zoomControl: false,
      scrollWheelZoom: false,
    });
    L.control.zoom({ zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(mapa);
    mapa.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
    L.tileLayer(URL_TESELAS, { maxZoom: 19, attribution: ATRIBUCION_OSM }).addTo(mapa);

    // La rueda solo hace zoom cuando el mapa tiene el foco: así no atrapa el scroll de la página
    mapa.on('focus', () => mapa.scrollWheelZoom.enable());
    mapa.on('blur', () => mapa.scrollWheelZoom.disable());

    if (this.editable()) {
      mapa.on('click', (e: L.LeafletMouseEvent) => this.emitir(e.latlng));
    }
    // Los enlaces internos de los popups navegan dentro de la aplicación, sin recargar
    mapa.on('popupopen', (e: L.PopupEvent) => this.enlazarPopup(e.popup.getElement()));

    this.capa = this.agrupar()
      ? L.markerClusterGroup({
          showCoverageOnHover: false,
          maxClusterRadius: 48,
          iconCreateFunction: (grupo) =>
            L.divIcon({ html: htmlGrupo(grupo.getChildCount()), className: 'grupo-mapa-contenedor', iconSize: [44, 44] }),
        })
      : L.layerGroup();
    this.capa.addTo(mapa);
    this.mapa = mapa;

    // Si el mapa estaba oculto o cambia de tamaño (alternar Lista/Mapa, girar el móvil), se recalcula
    if (typeof ResizeObserver !== 'undefined') {
      this.observador = new ResizeObserver(() => mapa.invalidateSize());
      this.observador.observe(elemento);
    }
    this.pintar(this.marcadores());
  }

  ngOnDestroy(): void {
    this.observador?.disconnect();
    this.mapa?.remove();
    this.mapa = null;
  }

  private emitir(latlng: L.LatLng): void {
    this.posicion.emit({ lat: redondear(latlng.lat), lng: redondear(latlng.lng) });
  }

  private pintar(lista: MarcadorMapa[]): void {
    const mapa = this.mapa;
    const capa = this.capa;
    if (!mapa || !capa) return;
    capa.clearLayers();

    const marcadores = lista.map((m) => this.crearMarcador(m));
    if (this.agrupar()) (capa as L.MarkerClusterGroup).addLayers(marcadores);
    else marcadores.forEach((m) => capa.addLayer(m));

    this.encuadrar(lista);
    this.pintadoInicial = false;
  }

  private crearMarcador(datos: MarcadorMapa): L.Marker {
    const icono = L.divIcon({
      html: htmlMarcador(datos.disciplina),
      className: 'marcador-mapa-contenedor',
      iconSize: TAMANO_MARCADOR,
      iconAnchor: ANCLA_MARCADOR,
      popupAnchor: ANCLA_POPUP,
    });
    const marcador = L.marker([datos.lat, datos.lng], {
      icon: icono,
      title: datos.titulo,
      keyboard: true,
      draggable: this.editable(),
      autoPan: true,
    });
    // Leaflet le da role="button": el aria-label asegura el nombre accesible en todos los lectores
    marcador.on('add', () => marcador.getElement()?.setAttribute('aria-label', datos.titulo));
    if (datos.popup) {
      marcador.bindPopup(() => datos.popup!(), { closeButton: true, maxWidth: 260, minWidth: 200 });
    }
    if (this.editable()) {
      marcador.on('dragend', () => this.emitir(marcador.getLatLng()));
    }
    return marcador;
  }

  private encuadrar(lista: MarcadorMapa[]): void {
    const mapa = this.mapa!;
    if (lista.length === 0) {
      if (this.pintadoInicial || !this.editable()) mapa.setView([CENTRO_TENERIFE.lat, CENTRO_TENERIFE.lng], ZOOM_ISLA);
      return;
    }
    if (lista.length === 1) {
      const punto = L.latLng(lista[0].lat, lista[0].lng);
      // En el formulario: si el mapa ya está cerca (el usuario está ajustando el pin) no se cambia el
      // zoom y solo se desplaza si el punto se sale de la vista; si está lejos, se acerca al punto.
      if (this.editable() && !this.pintadoInicial && mapa.getZoom() >= ZOOM_AJUSTE) {
        if (!mapa.getBounds().contains(punto)) mapa.panTo(punto);
        return;
      }
      mapa.setView(punto, this.zoom());
      return;
    }
    const limites = L.latLngBounds(lista.map((m) => [m.lat, m.lng] as [number, number]));
    mapa.fitBounds(limites, { padding: [40, 40], maxZoom: 15 });
  }

  private enlazarPopup(elemento: HTMLElement | undefined): void {
    // Leaflet pone «Close popup» en inglés
    elemento?.querySelector('.leaflet-popup-close-button')?.setAttribute('aria-label', 'Cerrar');
    elemento?.querySelectorAll<HTMLAnchorElement>('a[data-ruta]').forEach((enlace) => {
      enlace.addEventListener('click', (evento) => {
        if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.button !== 0) return;
        evento.preventDefault();
        this.router.navigateByUrl(enlace.dataset['ruta']!);
      });
    });
  }
}
