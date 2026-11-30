// Datos de prueba compartidos por los tests unitarios (no se usan en la aplicación).
import { Evento, Usuario } from '../app/core/models';

const HORA = 3_600_000;

export function usuarioDePrueba(cambios: Partial<Usuario> = {}): Usuario {
  return { _id: 'u1', nombre: 'Lucía Ortega', email: 'lucia@ull.edu.es', nivel: 'intermedio', ...cambios };
}

export function eventoDePrueba(cambios: Partial<Evento> = {}): Evento {
  const inicio = Date.now() + 24 * HORA;
  const base: Evento = {
    _id: 'e1',
    titulo: 'Pachanga de Jueves',
    descripcion: 'Traed agua',
    disciplina: 'futbol',
    nivel: 'intermedio',
    ubicacion: { instalacion: 'Pabellón ULL', zona: 'La Laguna' },
    fechaInicio: new Date(inicio).toISOString(),
    fechaFin: new Date(inicio + HORA).toISOString(),
    aforoMin: 2,
    aforoMax: 4,
    organizador: { _id: 'org', nombre: 'Organizador' },
    estado: 'activo',
    inscritos: [{ usuario: { _id: 'org', nombre: 'Organizador' }, fechaInscripcion: new Date().toISOString() }],
    plazasLibres: 3,
    completo: false,
    finalizado: false,
  };
  const evento = { ...base, ...cambios };
  if (!('plazasLibres' in cambios)) evento.plazasLibres = evento.aforoMax - evento.inscritos.length;
  if (!('completo' in cambios)) evento.completo = evento.plazasLibres <= 0;
  return evento;
}

// Lista de n inscritos: el organizador, los ids indicados y jugadores genéricos hasta completar n
export function inscritos(n: number, incluir: string[] = []) {
  const lista = [{ usuario: { _id: 'org', nombre: 'Organizador' }, fechaInscripcion: '' }];
  for (const id of incluir) lista.push({ usuario: { _id: id, nombre: `Jugador ${id}` }, fechaInscripcion: '' });
  for (let i = lista.length; i < n; i++) lista.push({ usuario: { _id: `j${i}`, nombre: `Jugador ${i}` }, fechaInscripcion: '' });
  return lista;
}
