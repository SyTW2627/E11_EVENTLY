// Utilidades de presentación de eventos compartidas por el tablón, el detalle y el perfil.
import { Evento, NOMBRE_DISCIPLINA, NOMBRE_NIVEL } from '../models';

export type EstadoEvento = 'abierto' | 'completo' | 'finalizado' | 'cancelado';

export const NOMBRE_ESTADO: Record<EstadoEvento, string> = {
  abierto: 'Abierto',
  completo: 'Completo',
  finalizado: 'Finalizado',
  cancelado: 'Cancelado',
};

const mismoId = (a: unknown, b: unknown) => !!a && !!b && String(a) === String(b);

// Estado que ve el usuario: cancelado y finalizado tienen prioridad sobre el aforo.
export function estadoEvento(evento: Evento, ahora = Date.now()): EstadoEvento {
  if (evento.estado === 'cancelado') return 'cancelado';
  if (evento.finalizado || new Date(evento.fechaFin).getTime() <= ahora) return 'finalizado';
  if (plazasLibres(evento) <= 0) return 'completo';
  return 'abierto';
}

export function plazasLibres(evento: Evento): number {
  if (typeof evento.plazasLibres === 'number') return Math.max(0, evento.plazasLibres);
  return Math.max(0, evento.aforoMax - (evento.inscritos?.length ?? 0));
}

export function esOrganizador(evento: Evento, idUsuario: string | null | undefined): boolean {
  const organizador = evento.organizador as unknown;
  const idOrganizador = typeof organizador === 'string' ? organizador : evento.organizador?._id;
  return mismoId(idOrganizador, idUsuario);
}

export function estaInscrito(evento: Evento, idUsuario: string | null | undefined): boolean {
  return (evento.inscritos ?? []).some((inscrito) => {
    const usuario = inscrito.usuario as unknown;
    const id = typeof usuario === 'string' ? usuario : inscrito.usuario?._id;
    return mismoId(id, idUsuario);
  });
}

export function porcentajeOcupacion(evento: Evento): number {
  if (!evento.aforoMax) return 0;
  return Math.min(100, Math.round(((evento.inscritos?.length ?? 0) / evento.aforoMax) * 100));
}

export const nombreDisciplina = (valor: string) => NOMBRE_DISCIPLINA[valor as keyof typeof NOMBRE_DISCIPLINA] ?? valor;
export const nombreNivel = (valor: string) => NOMBRE_NIVEL[valor as keyof typeof NOMBRE_NIVEL] ?? valor;
