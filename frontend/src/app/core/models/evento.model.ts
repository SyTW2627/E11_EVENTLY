// Contrato de los eventos que devuelve la API (backend/src/models/Evento.js).
import { Disciplina, NivelEvento } from './dominio';
import { UsuarioPublico } from './usuario.model';

export interface Inscrito {
  usuario: UsuarioPublico;
  fechaInscripcion: string;
}

export interface Comentario {
  _id: string;
  autor: UsuarioPublico;
  texto: string;
  fecha: string;
}

// Punto GeoJSON: las coordenadas van en orden [longitud, latitud].
export interface PuntoGeo {
  type: 'Point';
  coordinates: [number, number];
}

export interface Ubicacion {
  instalacion: string;
  zona: string;
  // Opcional: los eventos publicados antes del mapa no tienen coordenadas
  coordenadas?: PuntoGeo;
}

export interface Evento {
  _id: string;
  titulo: string;
  descripcion?: string;
  disciplina: Disciplina;
  nivel: NivelEvento;
  ubicacion: Ubicacion;
  fechaInicio: string;
  fechaFin: string;
  aforoMin: number;
  aforoMax: number;
  organizador: UsuarioPublico;
  estado: 'activo' | 'cancelado';
  inscritos: Inscrito[];
  comentarios?: Comentario[];
  // Virtuales calculados por el backend
  plazasLibres: number;
  completo: boolean;
  finalizado: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Paginacion {
  total: number;
  pagina: number;
  limite: number;
  totalPaginas: number;
}

export interface RespuestaEventos {
  eventos: Evento[];
  paginacion: Paginacion;
}

export interface RespuestaEvento {
  mensaje?: string;
  evento: Evento;
}

export interface RespuestaListaEventos {
  eventos: Evento[];
}

// Filtros del tablón. Los vacíos no se envían.
export interface FiltrosEventos {
  q?: string;
  disciplina?: Disciplina | '';
  nivel?: NivelEvento | '';
  zona?: string;
  fecha?: string; // YYYY-MM-DD
}

// Cuerpo de POST /api/events y PUT /api/events/:id (en la edición todos son opcionales).
export interface DatosEvento {
  titulo: string;
  descripcion?: string;
  disciplina: Disciplina;
  nivel: NivelEvento;
  // En la edición, coordenadas: null quita la ubicación del mapa
  ubicacion: Omit<Ubicacion, 'coordenadas'> & { coordenadas?: PuntoGeo | null };
  fechaInicio: string; // ISO 8601
  fechaFin: string; // ISO 8601
  aforoMin: number;
  aforoMax: number;
}

// Resultado de GET /api/geocode
export interface ResultadoGeocodificacion {
  nombre: string;
  lat: number;
  lng: number;
}

export interface RespuestaGeocodificacion {
  resultados: ResultadoGeocodificacion[];
  cache?: boolean;
}
