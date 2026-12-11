// Validación de las coordenadas de un evento (GeoJSON [lng, lat]) sin base de datos.
const mongoose = require('mongoose');
const Evento = require('../src/models/Evento');
const { coordenadasValidas, puntoDesde } = require('../src/utils/coordenadas');
const { filtrarCampos } = require('../src/services/eventos.service');
const ErrorApi = require('../src/utils/ErrorApi');

const manana = Date.now() + 24 * 60 * 60 * 1000;
const eventoValido = (ubicacion = {}) =>
  new Evento({
    titulo: 'Pachanga en La Laguna',
    disciplina: 'futbol',
    ubicacion: { instalacion: 'Campo de La Manzanilla', zona: 'La Laguna', ...ubicacion },
    fechaInicio: new Date(manana),
    fechaFin: new Date(manana + 90 * 60 * 1000),
    aforoMin: 2,
    aforoMax: 10,
    organizador: new mongoose.Types.ObjectId(),
  });

// Devuelve el error de validación del documento, o undefined si es válido.
const errorDe = (documento) => documento.validate().then(() => undefined, (err) => err);

describe('coordenadasValidas', () => {
  test.each([
    [[-16.3159, 28.4853], true],
    [[180, 90], true],
    [[-180, -90], true],
    [[0, 0], true],
    [[-180.0001, 28], false],
    [[181, 28], false],
    [[-16, 90.5], false],
    [[-16, -91], false],
    [[Number.NaN, 28], false],
    [[Infinity, 28], false],
    [['-16.3', '28.4'], false],
    [[-16.3], false],
    [[-16.3, 28.4, 10], false],
    [null, false],
    ['-16.3,28.4', false],
  ])('%j → %s', (coordenadas, esperado) => {
    expect(coordenadasValidas(coordenadas)).toBe(esperado);
  });

  test('puntoDesde crea un punto GeoJSON con la longitud primero', () => {
    expect(puntoDesde(28.48, -16.31)).toEqual({ type: 'Point', coordinates: [-16.31, 28.48] });
  });
});

describe('Modelo Evento: ubicacion.coordenadas', () => {
  test('un evento sin coordenadas sigue siendo válido (eventos antiguos)', async () => {
    const evento = eventoValido();
    expect(await errorDe(evento)).toBeUndefined();
    expect(evento.ubicacion.coordenadas).toBeUndefined();
    expect(evento.toJSON().ubicacion).not.toHaveProperty('coordenadas');
  });

  test('acepta un punto dentro de rango y fija type=Point por defecto', async () => {
    const evento = eventoValido({ coordenadas: { coordinates: [-16.3159, 28.4853] } });
    expect(await errorDe(evento)).toBeUndefined();
    expect(evento.toJSON().ubicacion.coordenadas).toEqual({ type: 'Point', coordinates: [-16.3159, 28.4853] });
  });

  test.each([
    ['latitud fuera de rango', [-16.3, 95]],
    ['longitud fuera de rango', [-200, 28.4]],
    ['un solo número', [-16.3]],
  ])('rechaza %s', async (_caso, coordinates) => {
    const error = await errorDe(eventoValido({ coordenadas: { type: 'Point', coordinates } }));
    expect(error).toBeDefined();
    expect(error.errors['ubicacion.coordenadas.coordinates'].message).toMatch(/longitud entre -180 y 180/);
  });

  test('rechaza un tipo distinto de Point', async () => {
    const error = await errorDe(eventoValido({ coordenadas: { type: 'Polygon', coordinates: [-16.3, 28.4] } }));
    expect(error.errors['ubicacion.coordenadas.type']).toBeDefined();
  });

  test('declara el índice 2dsphere sobre ubicacion.coordenadas', () => {
    const indices = Evento.schema.indexes().map(([campos]) => campos);
    expect(indices).toContainEqual({ 'ubicacion.coordenadas': '2dsphere' });
  });
});

describe('filtrarCampos: coordenadas en el cuerpo de la petición', () => {
  test('acepta un punto GeoJSON y conserva solo type y coordinates', () => {
    const datos = filtrarCampos({
      ubicacion: { instalacion: 'Pabellón', zona: 'Santa Cruz', coordenadas: { type: 'Point', coordinates: [-16.25, 28.46], extra: 1 } },
    });
    expect(datos.ubicacion.coordenadas).toEqual({ type: 'Point', coordinates: [-16.25, 28.46] });
  });

  test('null quita las coordenadas', () => {
    const datos = filtrarCampos({ ubicacion: { coordenadas: null } });
    expect(Object.hasOwn(datos.ubicacion, 'coordenadas')).toBe(true);
    expect(datos.ubicacion.coordenadas).toBeUndefined();
  });

  test.each([
    ['un texto', '28.4,-16.3'],
    ['un objeto sin coordinates', { lat: 28.4, lng: -16.3 }],
    ['otro tipo GeoJSON', { type: 'LineString', coordinates: [-16.3, 28.4] }],
  ])('rechaza %s con un 400 por campo', (_caso, coordenadas) => {
    expect.assertions(3);
    try {
      filtrarCampos({ ubicacion: { coordenadas } });
    } catch (err) {
      expect(err).toBeInstanceOf(ErrorApi);
      expect(err.status).toBe(400);
      expect(err.detalles).toHaveProperty(['ubicacion.coordenadas']);
    }
  });
});
