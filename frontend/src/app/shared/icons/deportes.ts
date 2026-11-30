// Identidad visual de cada deporte: el mismo icono y el mismo color de acento en tarjetas,
// fichas, perfil y filtros. Los colores salen de los tokens --color-deporte-* (tokens.css).
import { Disciplina } from '../../core/models';
import { NombreIcono } from './iconos';

export const ICONO_DEPORTE: Record<Disciplina, NombreIcono> = {
  futbol: 'futbol',
  'futbol-sala': 'futbol-sala',
  padel: 'padel',
  'voley-playa': 'voley-playa',
  baloncesto: 'baloncesto',
};

// Icono del deporte; si llega una disciplina desconocida se usa el genérico.
export function iconoDeporte(disciplina: string): NombreIcono {
  return ICONO_DEPORTE[disciplina as Disciplina] ?? 'deporte';
}

// Clase CSS que fija las variables --deporte-acento y --deporte-fondo (ver componentes.scss).
export function claseDeporte(disciplina: string): string {
  return disciplina in ICONO_DEPORTE ? `deporte--${disciplina}` : 'deporte--generico';
}
