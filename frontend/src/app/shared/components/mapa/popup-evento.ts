// Contenido del popup de un evento en el mapa del tablón: título, fecha, plazas libres y enlace.
// Se construye con nodos DOM y textContent para que ningún texto del usuario se interprete como HTML.
import { Evento } from '../../../core/models';
import { estadoEvento, plazasLibres } from '../../../core/utils/evento.utils';
import { latLngDe } from '../../../core/utils/geo.utils';
import { MarcadorMapa } from './mapa';

const formatoFecha = new Intl.DateTimeFormat('es-ES', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function nodo(etiqueta: string, clase: string, texto: string): HTMLElement {
  const elemento = document.createElement(etiqueta);
  elemento.className = clase;
  elemento.textContent = texto;
  return elemento;
}

export function textoPlazas(evento: Evento): string {
  const estado = estadoEvento(evento);
  if (estado === 'completo') return 'Completo: no quedan plazas';
  const libres = plazasLibres(evento);
  return libres === 1 ? 'Queda 1 plaza libre' : `Quedan ${libres} plazas libres`;
}

export function crearPopupEvento(evento: Evento): HTMLElement {
  const raiz = document.createElement('div');
  raiz.className = 'popup-evento';
  raiz.append(
    nodo('p', 'popup-evento__titulo', evento.titulo),
    nodo('p', 'popup-evento__dato', formatoFecha.format(new Date(evento.fechaInicio))),
    nodo('p', 'popup-evento__dato', `${evento.ubicacion.instalacion} · ${evento.ubicacion.zona}`),
    nodo('p', 'popup-evento__plazas', textoPlazas(evento))
  );
  const enlace = nodo('a', 'popup-evento__enlace', 'Ver ficha del evento') as HTMLAnchorElement;
  enlace.href = `/eventos/${encodeURIComponent(evento._id)}`;
  enlace.dataset['ruta'] = `/eventos/${encodeURIComponent(evento._id)}`;
  raiz.append(enlace);
  return raiz;
}

// Marcadores del tablón: solo los eventos con coordenadas válidas (los antiguos se ignoran).
export function marcadoresDeEventos(eventos: Evento[]): MarcadorMapa[] {
  return eventos.flatMap((evento) => {
    const punto = latLngDe(evento);
    if (!punto) return [];
    return [
      {
        id: evento._id,
        ...punto,
        disciplina: evento.disciplina,
        titulo: `${evento.titulo}. ${evento.ubicacion.instalacion}, ${evento.ubicacion.zona}`,
        popup: () => crearPopupEvento(evento),
      },
    ];
  });
}
