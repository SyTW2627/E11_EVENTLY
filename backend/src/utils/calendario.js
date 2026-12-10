// Rango de fechas de la cuadrícula mensual del calendario (semanas de lunes a domingo).
const ErrorApi = require('./ErrorApi');

const DIA_MS = 24 * 60 * 60 * 1000;
const FORMATO_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

// Día de la semana con el lunes como 0 y el domingo como 6.
const diaSemanaLunes = (fecha) => (fecha.getUTCDay() + 6) % 7;

// Para mes = "YYYY-MM" devuelve el intervalo [desde, hasta) que cubre la cuadrícula visible: del
// lunes anterior (o igual) al día 1 al domingo posterior (o igual) al último día. Se añade un día de
// margen por cada lado porque el cliente asigna los eventos a su día en hora LOCAL y cualquier zona
// horaria (Canarias incluida) está a menos de 24 h de UTC.
function rangoCuadricula(mes) {
  const coincidencia = typeof mes === 'string' ? FORMATO_MES.exec(mes.trim()) : null;
  if (!coincidencia) {
    throw new ErrorApi(400, 'Los datos enviados no son válidos', {
      mes: 'El mes debe tener el formato YYYY-MM (ejemplo: 2026-12)',
    });
  }
  const anio = Number(coincidencia[1]);
  const mesIndice = Number(coincidencia[2]) - 1;
  if (anio < 1970 || anio > 2100) {
    throw new ErrorApi(400, 'Los datos enviados no son válidos', { mes: 'El año debe estar entre 1970 y 2100' });
  }

  const primerDia = new Date(Date.UTC(anio, mesIndice, 1));
  const ultimoDia = new Date(Date.UTC(anio, mesIndice + 1, 0));
  const inicio = primerDia.getTime() - diaSemanaLunes(primerDia) * DIA_MS;
  const finExclusivo = ultimoDia.getTime() + (7 - diaSemanaLunes(ultimoDia)) * DIA_MS;

  return {
    mes: `${coincidencia[1]}-${coincidencia[2]}`,
    inicioCuadricula: new Date(inicio),
    finCuadricula: new Date(finExclusivo),
    desde: new Date(inicio - DIA_MS),
    hasta: new Date(finExclusivo + DIA_MS),
  };
}

module.exports = { rangoCuadricula };
