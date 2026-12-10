// Geocodificación de direcciones con Nominatim (OpenStreetMap) desde el backend.
// Cumple la política de uso de Nominatim (https://operations.osmfoundation.org/policies/nominatim/):
//  - una sola cola global con, como mucho, 1 petición por segundo;
//  - User-Agent que identifica a la aplicación (NOMINATIM_USER_AGENT);
//  - caché de resultados para no repetir consultas.
const { nominatimUrl, nominatimUserAgent } = require('../config/env');
const ErrorApi = require('../utils/ErrorApi');

const LONGITUD_MIN = 3;
const LONGITUD_MAX = 200;
const MAX_RESULTADOS = 5;
const TTL_CACHE_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRADAS_CACHE = 500;
const MAX_EN_COLA = 10;
// Recuadro de Canarias (lon. oeste, lat. norte, lon. este, lat. sur): da prioridad a los resultados
// de las islas sin excluir el resto de España.
const VIEWBOX_CANARIAS = '-18.4,29.5,-13.3,27.5';

const opciones = { intervaloMs: 1000, timeoutMs: 6000 };
const cache = new Map();
let ultimaPeticion = 0;
let cola = Promise.resolve();
let enCola = 0;

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

// Texto de búsqueda normalizado: sin espacios repetidos y en minúsculas (clave de la caché).
function normalizar(texto) {
  return String(texto ?? '').trim().replace(/\s+/g, ' ');
}

function validarConsulta(q) {
  if (typeof q !== 'string') {
    throw new ErrorApi(400, 'Los datos enviados no son válidos', { q: 'Indica la dirección o el lugar que quieres buscar' });
  }
  const consulta = normalizar(q);
  if (consulta.length < LONGITUD_MIN) {
    throw new ErrorApi(400, 'Los datos enviados no son válidos', {
      q: `Escribe al menos ${LONGITUD_MIN} caracteres para buscar`,
    });
  }
  if (consulta.length > LONGITUD_MAX) {
    throw new ErrorApi(400, 'Los datos enviados no son válidos', {
      q: `La búsqueda no puede superar los ${LONGITUD_MAX} caracteres`,
    });
  }
  return consulta;
}

function leerCache(clave, ahora = Date.now()) {
  const entrada = cache.get(clave);
  if (!entrada) return null;
  if (entrada.caduca <= ahora) {
    cache.delete(clave);
    return null;
  }
  return entrada.resultados;
}

function guardarCache(clave, resultados) {
  if (cache.size >= MAX_ENTRADAS_CACHE) cache.delete(cache.keys().next().value);
  cache.set(clave, { resultados, caduca: Date.now() + TTL_CACHE_MS });
}

// Espera su turno en la cola global para respetar el intervalo mínimo entre peticiones.
function esperarTurno() {
  if (enCola >= MAX_EN_COLA) {
    throw new ErrorApi(503, 'El buscador de direcciones está ocupado. Inténtalo de nuevo en unos segundos.');
  }
  enCola += 1;
  const turno = cola.then(async () => {
    const espera = ultimaPeticion + opciones.intervaloMs - Date.now();
    if (espera > 0) await esperar(espera);
    ultimaPeticion = Date.now();
  });
  cola = turno.catch(() => {});
  return turno.finally(() => {
    enCola -= 1;
  });
}

// Convierte la respuesta de Nominatim (formato jsonv2) a { nombre, lat, lng }.
function adaptarResultados(datos) {
  if (!Array.isArray(datos)) return [];
  return datos
    .map((r) => ({ nombre: String(r.display_name ?? r.name ?? ''), lat: Number(r.lat), lng: Number(r.lon) }))
    .filter((r) => r.nombre && Number.isFinite(r.lat) && Number.isFinite(r.lng))
    .slice(0, MAX_RESULTADOS);
}

async function consultarNominatim(consulta) {
  const url = new URL(`${nominatimUrl}/search`);
  url.search = new URLSearchParams({
    q: consulta,
    format: 'jsonv2',
    limit: String(MAX_RESULTADOS),
    countrycodes: 'es',
    'accept-language': 'es',
    viewbox: VIEWBOX_CANARIAS,
    bounded: '0',
  }).toString();

  let respuesta;
  try {
    respuesta = await fetch(url, {
      headers: { 'User-Agent': nominatimUserAgent, Accept: 'application/json' },
      signal: AbortSignal.timeout(opciones.timeoutMs),
    });
  } catch (err) {
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new ErrorApi(504, 'El buscador de direcciones no responde. Coloca el pin en el mapa a mano.');
    }
    throw new ErrorApi(502, 'No se pudo contactar con el buscador de direcciones. Coloca el pin en el mapa a mano.');
  }

  if (!respuesta.ok) {
    throw new ErrorApi(502, 'El buscador de direcciones ha fallado. Coloca el pin en el mapa a mano.');
  }
  try {
    return adaptarResultados(await respuesta.json());
  } catch {
    throw new ErrorApi(502, 'El buscador de direcciones ha devuelto una respuesta no válida.');
  }
}

// GET /api/geocode?q=: devuelve hasta 5 lugares que encajan con el texto.
async function buscar(q) {
  const consulta = validarConsulta(q);
  const clave = consulta.toLowerCase();

  const cacheada = leerCache(clave);
  if (cacheada) return { resultados: cacheada, cache: true };

  await esperarTurno();
  // Mientras esperaba, otra petición pudo haber traído la misma consulta
  const recienCacheada = leerCache(clave);
  if (recienCacheada) return { resultados: recienCacheada, cache: true };

  const resultados = await consultarNominatim(consulta);
  guardarCache(clave, resultados);
  return { resultados, cache: false };
}

// Solo para los tests: vacía la caché y la cola y permite acortar los tiempos.
function _reiniciar(cambios = {}) {
  cache.clear();
  ultimaPeticion = 0;
  cola = Promise.resolve();
  enCola = 0;
  Object.assign(opciones, { intervaloMs: 1000, timeoutMs: 6000 }, cambios);
}

module.exports = { buscar, normalizar, adaptarResultados, _reiniciar };
