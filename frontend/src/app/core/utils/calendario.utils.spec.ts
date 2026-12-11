import { afterEach, describe, expect, it } from 'vitest';
import {
  agruparPorDia,
  claveDia,
  cuadriculaMes,
  diaSemanaLunes,
  diasDelMes,
  enSemanas,
  esBisiesto,
  fechaLarga,
  mesParam,
  mismoDiaEnMes,
  nombreMes,
  sumarDias,
  sumarMeses,
} from './calendario.utils';

const HOY = new Date(2026, 11, 10, 12); // 10 de diciembre de 2026

describe('calendario.utils: días del mes', () => {
  it.each([
    [2026, 0, 31],
    [2026, 1, 28],
    [2024, 1, 29],
    [2000, 1, 29],
    [1900, 1, 28],
    [2026, 3, 30],
    [2026, 10, 30],
    [2026, 11, 31],
  ])('%i-%i tiene %i días', (anio, mes, dias) => {
    expect(diasDelMes(anio, mes)).toBe(dias);
  });

  it('años bisiestos: cada 4, salvo siglos no divisibles entre 400', () => {
    expect([2024, 2000, 2028].map(esBisiesto)).toEqual([true, true, true]);
    expect([2026, 1900, 2100].map(esBisiesto)).toEqual([false, false, false]);
  });

  it('la semana empieza en lunes', () => {
    expect(diaSemanaLunes(new Date(2026, 11, 7))).toBe(0); // lunes
    expect(diaSemanaLunes(new Date(2026, 11, 13))).toBe(6); // domingo
  });
});

describe('calendario.utils: cuadrícula', () => {
  it('diciembre de 2026 empieza el lunes 30 de noviembre y acaba el domingo 3 de enero', () => {
    const dias = cuadriculaMes({ anio: 2026, mes: 11 }, HOY);
    expect(dias).toHaveLength(35);
    expect(dias[0].clave).toBe('2026-11-30');
    expect(dias[0].delMes).toBe(false);
    expect(dias[1].clave).toBe('2026-12-01');
    expect(dias.at(-1)!.clave).toBe('2027-01-03');
    expect(dias.filter((d) => d.delMes)).toHaveLength(31);
    expect(dias.filter((d) => d.esHoy).map((d) => d.clave)).toEqual(['2026-12-10']);
  });

  it('febrero de 2021 (28 días empezando en lunes) ocupa exactamente 4 semanas sin relleno', () => {
    const dias = cuadriculaMes({ anio: 2021, mes: 1 }, HOY);
    expect(dias).toHaveLength(28);
    expect(dias.every((d) => d.delMes)).toBe(true);
  });

  it('febrero bisiesto de 2024 incluye el 29', () => {
    const dias = cuadriculaMes({ anio: 2024, mes: 1 }, HOY);
    expect(dias.filter((d) => d.delMes).at(-1)!.clave).toBe('2024-02-29');
    expect(dias[0].clave).toBe('2024-01-29');
  });

  it('un mes de 31 días que empieza en domingo necesita 6 semanas (marzo de 2026)', () => {
    const dias = cuadriculaMes({ anio: 2026, mes: 2 }, HOY);
    expect(dias).toHaveLength(42);
    expect(dias[6].clave).toBe('2026-03-01');
    expect(enSemanas(dias)).toHaveLength(6);
    expect(enSemanas(dias).every((s) => s.length === 7)).toBe(true);
  });

  it('cada fila empieza en lunes y todos los días son consecutivos', () => {
    const dias = cuadriculaMes({ anio: 2026, mes: 9 }, HOY);
    enSemanas(dias).forEach((semana) => expect(diaSemanaLunes(semana[0].fecha)).toBe(0));
    for (let i = 1; i < dias.length; i++) expect(claveDia(sumarDias(dias[i - 1].fecha, 1))).toBe(dias[i].clave);
  });
});

describe('calendario.utils: navegación', () => {
  it('cambio de año hacia delante y hacia atrás', () => {
    expect(sumarMeses({ anio: 2026, mes: 11 }, 1)).toEqual({ anio: 2027, mes: 0 });
    expect(sumarMeses({ anio: 2027, mes: 0 }, -1)).toEqual({ anio: 2026, mes: 11 });
    expect(sumarMeses({ anio: 2026, mes: 5 }, -18)).toEqual({ anio: 2024, mes: 11 });
    expect(mesParam({ anio: 2027, mes: 0 })).toBe('2027-01');
  });

  it('sumarDias cruza meses y años', () => {
    expect(claveDia(sumarDias(new Date(2026, 11, 31), 1))).toBe('2027-01-01');
    expect(claveDia(sumarDias(new Date(2024, 2, 1), -1))).toBe('2024-02-29');
    expect(claveDia(sumarDias(new Date(2026, 11, 3), -7))).toBe('2026-11-26');
  });

  it('mismoDiaEnMes ajusta al último día cuando no existe', () => {
    expect(claveDia(mismoDiaEnMes(new Date(2026, 0, 31), 1))).toBe('2026-02-28');
    expect(claveDia(mismoDiaEnMes(new Date(2024, 0, 31), 1))).toBe('2024-02-29');
    expect(claveDia(mismoDiaEnMes(new Date(2026, 2, 31), -1))).toBe('2026-02-28');
    expect(claveDia(mismoDiaEnMes(new Date(2026, 11, 15), 1))).toBe('2027-01-15');
  });

  it('nombres en español', () => {
    expect(nombreMes({ anio: 2026, mes: 11 })).toBe('Diciembre de 2026');
    expect(fechaLarga(new Date(2026, 11, 15, 12))).toBe('martes, 15 de diciembre de 2026');
  });
});

describe('calendario.utils: eventos por día', () => {
  it('agrupa por día local y ordena por hora', () => {
    const grupos = agruparPorDia([
      { id: 'b', fechaInicio: new Date(2026, 11, 15, 19).toISOString() },
      { id: 'a', fechaInicio: new Date(2026, 11, 15, 9).toISOString() },
      { id: 'c', fechaInicio: new Date(2026, 11, 16, 0, 30).toISOString() },
    ]);
    expect(grupos.get('2026-12-15')!.map((e) => e.id)).toEqual(['a', 'b']);
    expect(grupos.get('2026-12-16')!.map((e) => e.id)).toEqual(['c']);
  });
});

// Zona horaria de Canarias: horario de verano del último domingo de marzo al último de octubre.
// Node permite cambiar la variable TZ en caliente; se restaura al terminar.
// (Los tests corren en Node; se accede a process sin depender de los tipos de Node.)
const entorno = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

describe('calendario.utils en Atlantic/Canary (cambio de hora)', () => {
  const tzOriginal = entorno['TZ'];
  afterEach(() => {
    if (tzOriginal === undefined) delete entorno['TZ'];
    else entorno['TZ'] = tzOriginal;
  });

  it('marzo y octubre de 2026 tienen todos sus días una sola vez', () => {
    entorno['TZ'] = 'Atlantic/Canary';
    for (const mes of [2, 9]) {
      const delMes = cuadriculaMes({ anio: 2026, mes }, HOY).filter((d) => d.delMes).map((d) => d.dia);
      expect(delMes).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
    }
    expect(claveDia(sumarDias(new Date(2026, 2, 28, 12), 1))).toBe('2026-03-29');
    expect(claveDia(sumarDias(new Date(2026, 9, 25, 12), 1))).toBe('2026-10-26');
  });

  it('un evento a las 00:30 de Canarias (23:30 UTC del día anterior en invierno) cae en su día local', () => {
    entorno['TZ'] = 'Atlantic/Canary';
    // La zona horaria se ha aplicado de verdad: en verano Canarias es UTC+1
    expect(new Date('2026-06-30T23:30:00.000Z').getHours()).toBe(0);
    expect(new Date('2026-12-16T00:30:00.000Z').getHours()).toBe(0);
    // 16 de diciembre a las 00:30 en Canarias (UTC+0 en invierno) y 1 de julio a las 00:30 (UTC+1 en verano)
    const grupos = agruparPorDia([
      { fechaInicio: '2026-12-16T00:30:00.000Z' },
      { fechaInicio: '2026-06-30T23:30:00.000Z' },
    ]);
    expect([...grupos.keys()]).toEqual(['2026-07-01', '2026-12-16']);
  });
});
