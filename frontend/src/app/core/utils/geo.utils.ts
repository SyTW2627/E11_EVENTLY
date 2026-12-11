// Utilidades de coordenadas para el mapa (Leaflet usa [lat, lng]; GeoJSON, [lng, lat]).
import { Evento, PuntoGeo } from '../models';

export interface LatLng {
  lat: number;
  lng: number;
}

// Centro por defecto de los mapas: Santa Cruz y La Laguna (Tenerife).
export const CENTRO_TENERIFE: LatLng = { lat: 28.4682, lng: -16.2934 };
export const ZOOM_ISLA = 10;
export const ZOOM_CALLE = 16;

export function latitudValida(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= -90 && valor <= 90;
}

export function longitudValida(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= -180 && valor <= 180;
}

export function puntoDesde(lat: number, lng: number): PuntoGeo {
  return { type: 'Point', coordinates: [lng, lat] };
}

// Coordenadas de un evento, o null si no tiene (eventos antiguos) o están mal formadas.
export function latLngDe(evento: Pick<Evento, 'ubicacion'> | null | undefined): LatLng | null {
  const coords = evento?.ubicacion?.coordenadas?.coordinates;
  if (!Array.isArray(coords) || coords.length !== 2) return null;
  const [lng, lat] = coords;
  return latitudValida(lat) && longitudValida(lng) ? { lat, lng } : null;
}

// Redondeo a 6 decimales (~10 cm): suficiente y evita ruido al arrastrar el pin.
export const redondear = (valor: number) => Math.round(valor * 1e6) / 1e6;

// Enlaces externos para llegar al sitio. Se abren en otra pestaña con rel="noopener noreferrer".
export function enlaceComoLlegar({ lat, lng }: LatLng): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function enlaceOpenStreetMap({ lat, lng }: LatLng): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;
}
