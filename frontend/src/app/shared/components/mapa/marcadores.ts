// Marcadores propios del mapa: un pin SVG con el icono y el color de acento de cada deporte.
// Se usan en lugar del icono por defecto de Leaflet, que el bundler no resuelve bien (imágenes
// referenciadas desde su CSS) y que no distingue deportes.
import { ICONOS } from '../../icons/iconos';
import { claseDeporte, iconoDeporte } from '../../icons/deportes';

export const TAMANO_MARCADOR: [number, number] = [36, 46];
// Punta del pin (donde está la coordenada) y posición del popup respecto a ella
export const ANCLA_MARCADOR: [number, number] = [18, 45];
export const ANCLA_POPUP: [number, number] = [0, -40];

const PIN = 'M18 44.5S4 31.6 4 19a14 14 0 0 1 28 0c0 12.6-14 25.5-14 25.5z';

// HTML del pin. Solo contiene trazados del set de iconos y una clase de deporte conocida: nunca texto
// que venga del usuario, por eso es seguro pasarlo a L.divIcon.
export function htmlMarcador(disciplina: string): string {
  const trazos = ICONOS[iconoDeporte(disciplina)].map((d) => `<path d="${d}"/>`).join('');
  return (
    `<span class="marcador-mapa ${claseDeporte(disciplina)}">` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 46" width="36" height="46" aria-hidden="true" focusable="false">` +
    `<path class="marcador-mapa__pin" d="${PIN}"/>` +
    `<g transform="translate(8 9) scale(0.8333)" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${trazos}</g>` +
    `</svg></span>`
  );
}

// Icono de un grupo de marcadores (markercluster). El número va oculto a los lectores de pantalla y
// se acompaña de un texto completo para que el botón tenga un nombre comprensible.
export function htmlGrupo(cantidad: number): string {
  const n = Math.max(0, Math.floor(cantidad));
  return (
    `<span class="grupo-mapa"><span aria-hidden="true">${n}</span>` +
    `<span class="sr-only">${n} eventos en esta zona. Pulsa para acercar.</span></span>`
  );
}
