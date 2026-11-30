// Valores de dominio compartidos con el backend (backend/src/utils/constantes.js).

export const DISCIPLINAS = ['futbol', 'futbol-sala', 'padel', 'voley-playa', 'baloncesto'] as const;
export type Disciplina = (typeof DISCIPLINAS)[number];

export const NIVELES = ['principiante', 'intermedio', 'avanzado'] as const;
export type Nivel = (typeof NIVELES)[number];
export type NivelEvento = Nivel | 'todos';

export const NOMBRE_DISCIPLINA: Record<Disciplina, string> = {
  futbol: 'Fútbol',
  'futbol-sala': 'Fútbol sala',
  padel: 'Pádel',
  'voley-playa': 'Vóley playa',
  baloncesto: 'Baloncesto',
};

export const NOMBRE_NIVEL: Record<NivelEvento, string> = {
  principiante: 'Principiante',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
  todos: 'Todos los niveles',
};

export const OPCIONES_DISCIPLINA = DISCIPLINAS.map((valor) => ({ valor, nombre: NOMBRE_DISCIPLINA[valor] }));
export const OPCIONES_NIVEL = NIVELES.map((valor) => ({ valor, nombre: NOMBRE_NIVEL[valor] }));
export const OPCIONES_NIVEL_EVENTO = [...NIVELES, 'todos' as const].map((valor) => ({
  valor,
  nombre: NOMBRE_NIVEL[valor],
}));
