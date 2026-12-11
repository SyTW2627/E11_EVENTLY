// Contrato de GET /api/users/me/calendario?mes=YYYY-MM.
import { Disciplina } from './dominio';

export type RolCalendario = 'organizador' | 'inscrito';

export interface EventoCalendario {
  _id: string;
  titulo: string;
  disciplina: Disciplina;
  ubicacion: { instalacion: string; zona: string };
  fechaInicio: string;
  fechaFin: string;
  finalizado: boolean;
  rol: RolCalendario;
}

export interface RespuestaCalendario {
  mes: string; // YYYY-MM
  desde: string;
  hasta: string;
  eventos: EventoCalendario[];
}
