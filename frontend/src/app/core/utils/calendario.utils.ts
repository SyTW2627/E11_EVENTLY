// Lógica de fechas del calendario mensual (semana de lunes a domingo, en hora local).
// Reglas para evitar los errores típicos:
//  - Los días se generan con new Date(año, mes, día + n): JavaScript ajusta el desbordamiento de
//    meses y años, y nunca se suman 24 h en milisegundos (el cambio de hora haría que un día durase
//    23 o 25 h y se podrían saltar o repetir días).
//  - Un evento pertenece al día LOCAL de su fechaInicio (la API la da en UTC): así coincide con la
//    fecha que muestra la ficha y un partido a las 00:30 no aparece el día anterior.

export interface DiaCuadricula {
  fecha: Date;
  clave: string; // YYYY-MM-DD local
  dia: number;
  delMes: boolean;
  esHoy: boolean;
}

export interface MesAnio {
  anio: number;
  mes: number; // 0 = enero
}

const dos = (n: number) => String(n).padStart(2, '0');

export const claveDia = (fecha: Date): string => `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;

export const esBisiesto = (anio: number): boolean => (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0;

export const diasDelMes = (anio: number, mes: number): number => new Date(anio, mes + 1, 0).getDate();

// Lunes = 0 … domingo = 6
export const diaSemanaLunes = (fecha: Date): number => (fecha.getDay() + 6) % 7;

// Suma días de calendario (no milisegundos). Mantiene la hora a mediodía para no caer en un hueco
// de cambio de hora en las zonas donde el cambio es a medianoche.
export const sumarDias = (fecha: Date, dias: number): Date =>
  new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias, 12);

export function sumarMeses({ anio, mes }: MesAnio, n: number): MesAnio {
  const d = new Date(anio, mes + n, 1, 12);
  return { anio: d.getFullYear(), mes: d.getMonth() };
}

export const mesParam = ({ anio, mes }: MesAnio): string => `${anio}-${dos(mes + 1)}`;

export const mesDe = (fecha: Date): MesAnio => ({ anio: fecha.getFullYear(), mes: fecha.getMonth() });

export const mismoMes = (a: MesAnio, b: MesAnio): boolean => a.anio === b.anio && a.mes === b.mes;

// Días de la cuadrícula: semanas completas de lunes a domingo, con los días de relleno del mes
// anterior y del siguiente (delMes = false). Entre 4 y 6 semanas según el mes.
export function cuadriculaMes({ anio, mes }: MesAnio, hoy: Date = new Date()): DiaCuadricula[] {
  const primero = new Date(anio, mes, 1, 12);
  const relleno = diaSemanaLunes(primero);
  const total = Math.ceil((relleno + diasDelMes(anio, mes)) / 7) * 7;
  const claveHoy = claveDia(hoy);
  return Array.from({ length: total }, (_, i) => {
    const fecha = new Date(anio, mes, 1 - relleno + i, 12);
    const clave = claveDia(fecha);
    return { fecha, clave, dia: fecha.getDate(), delMes: fecha.getMonth() === mes, esHoy: clave === claveHoy };
  });
}

export function enSemanas<T>(dias: T[]): T[][] {
  const semanas: T[][] = [];
  for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7));
  return semanas;
}

// Agrupa los eventos por el día local de su inicio, ordenados por hora.
export function agruparPorDia<T extends { fechaInicio: string }>(eventos: T[]): Map<string, T[]> {
  const grupos = new Map<string, T[]>();
  const ordenados = [...eventos].sort((a, b) => new Date(a.fechaInicio).getTime() - new Date(b.fechaInicio).getTime());
  for (const evento of ordenados) {
    const clave = claveDia(new Date(evento.fechaInicio));
    grupos.set(clave, [...(grupos.get(clave) ?? []), evento]);
  }
  return grupos;
}

// Mismo día del mes en otro mes, ajustado al último día si no existe (31 de enero → 28/29 de febrero).
export function mismoDiaEnMes(fecha: Date, n: number): Date {
  const destino = sumarMeses(mesDe(fecha), n);
  const dia = Math.min(fecha.getDate(), diasDelMes(destino.anio, destino.mes));
  return new Date(destino.anio, destino.mes, dia, 12);
}

const formatoMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
const formatoDiaLargo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const formatoHora = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });

const capitalizar = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

// «Diciembre de 2026»
export const nombreMes = ({ anio, mes }: MesAnio): string => capitalizar(formatoMes.format(new Date(anio, mes, 1, 12)));

// «martes, 15 de diciembre de 2026»
export const fechaLarga = (fecha: Date): string => formatoDiaLargo.format(fecha);

export const horaLocal = (iso: string): string => formatoHora.format(new Date(iso));
