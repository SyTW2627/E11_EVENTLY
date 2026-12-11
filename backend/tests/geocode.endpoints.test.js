// Endpoint GET /api/geocode con Nominatim simulado (no se sale a internet).
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const geocodificacion = require('../src/services/geocodificacion.service');
const geocodeRoutes = require('../src/routes/geocode.routes');

const secret = process.env.JWT_SECRET || 'secreto_temporal_evently_2026';
const token = (id = '507f1f77bcf86cd799439011') =>
  jwt.sign({ usuario: { id, email: `${id}@mail.com`, rol: 'user' } }, secret, { expiresIn: '1h' });

const RESPUESTA_NOMINATIM = [
  { display_name: 'Pabellón Juan Ríos Tejera, Santa Cruz de Tenerife', lat: '28.4636', lon: '-16.2518' },
  { display_name: 'Sin coordenadas', lat: 'x', lon: 'y' },
];

const respuestaFetch = (cuerpo, ok = true, status = 200) => ({ ok, status, json: async () => cuerpo });

describe('GET /api/geocode', () => {
  const fetchOriginal = global.fetch;

  beforeEach(() => {
    geocodificacion._reiniciar({ intervaloMs: 0 });
    geocodeRoutes.limitePorUsuario.reiniciar();
    global.fetch = jest.fn().mockResolvedValue(respuestaFetch(RESPUESTA_NOMINATIM));
  });

  afterAll(() => {
    global.fetch = fetchOriginal;
  });

  test('sin sesión responde 401 y no consulta Nominatim', async () => {
    const res = await request(app).get('/api/geocode?q=Pabellón');
    expect(res.status).toBe(401);
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('devuelve resultados { nombre, lat, lng } y descarta los que no tienen coordenadas', async () => {
    const res = await request(app).get('/api/geocode').query({ q: 'Pabellón Juan Ríos' }).set('Authorization', `Bearer ${token()}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      resultados: [{ nombre: 'Pabellón Juan Ríos Tejera, Santa Cruz de Tenerife', lat: 28.4636, lng: -16.2518 }],
      cache: false,
    });
  });

  test('llama a Nominatim con User-Agent propio, idioma español y prioridad a Canarias', async () => {
    await request(app).get('/api/geocode').query({ q: '  Campo   de La Manzanilla ' }).set('Authorization', `Bearer ${token()}`);
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, opciones] = global.fetch.mock.calls[0];
    const params = new URL(url).searchParams;
    expect(params.get('q')).toBe('Campo de La Manzanilla');
    expect(params.get('format')).toBe('jsonv2');
    expect(params.get('accept-language')).toBe('es');
    expect(params.get('countrycodes')).toBe('es');
    expect(params.get('viewbox')).toBeTruthy();
    expect(opciones.headers['User-Agent']).toMatch(/^Evently\//);
  });

  test('cachea las consultas: la segunda (aunque cambien mayúsculas y espacios) no llama a Nominatim', async () => {
    const auth = { Authorization: `Bearer ${token()}` };
    await request(app).get('/api/geocode').query({ q: 'Playa de Las Teresitas' }).set(auth);
    const res = await request(app).get('/api/geocode').query({ q: 'playa  de las teresitas' }).set(auth);
    expect(res.status).toBe(200);
    expect(res.body.cache).toBe(true);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test('respeta el intervalo mínimo entre peticiones a Nominatim', async () => {
    geocodificacion._reiniciar({ intervaloMs: 150 });
    const instantes = [];
    global.fetch.mockImplementation(async () => {
      instantes.push(Date.now());
      return respuestaFetch([]);
    });
    const auth = { Authorization: `Bearer ${token()}` };
    await Promise.all([
      request(app).get('/api/geocode').query({ q: 'Tacoronte' }).set(auth),
      request(app).get('/api/geocode').query({ q: 'La Orotava' }).set(auth),
    ]);
    expect(instantes).toHaveLength(2);
    expect(instantes[1] - instantes[0]).toBeGreaterThanOrEqual(140);
  });

  test.each([
    ['sin q', {}],
    ['q demasiado corta', { q: 'ab' }],
    ['q demasiado larga', { q: 'x'.repeat(201) }],
  ])('%s → 400 con detalle en q', async (_caso, query) => {
    const res = await request(app).get('/api/geocode').query(query).set('Authorization', `Bearer ${token()}`);
    expect(res.status).toBe(400);
    expect(res.body.detalles).toHaveProperty('q');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('si Nominatim responde con error → 502 con mensaje para colocar el pin a mano', async () => {
    global.fetch.mockResolvedValue(respuestaFetch({}, false, 503));
    const res = await request(app).get('/api/geocode').query({ q: 'Tacoronte' }).set('Authorization', `Bearer ${token()}`);
    expect(res.status).toBe(502);
    expect(res.body.mensaje).toMatch(/pin en el mapa a mano/);
  });

  test('si Nominatim no responde a tiempo → 504', async () => {
    global.fetch.mockRejectedValue(Object.assign(new Error('timeout'), { name: 'TimeoutError' }));
    const res = await request(app).get('/api/geocode').query({ q: 'Tacoronte' }).set('Authorization', `Bearer ${token()}`);
    expect(res.status).toBe(504);
  });

  test('si falla la red → 502 y no se cachea el error', async () => {
    global.fetch.mockRejectedValueOnce(new TypeError('fetch failed'));
    const auth = { Authorization: `Bearer ${token()}` };
    const fallo = await request(app).get('/api/geocode').query({ q: 'Tacoronte' }).set(auth);
    expect(fallo.status).toBe(502);
    const reintento = await request(app).get('/api/geocode').query({ q: 'Tacoronte' }).set(auth);
    expect(reintento.status).toBe(200);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  test('cada usuario tiene un límite de búsquedas por minuto (429 con Retry-After)', async () => {
    const auth = { Authorization: `Bearer ${token('507f1f77bcf86cd799439022')}` };
    for (let i = 0; i < 30; i += 1) {
      const res = await request(app).get('/api/geocode').query({ q: `Calle ${i} La Laguna` }).set(auth);
      expect(res.status).toBe(200);
    }
    const bloqueada = await request(app).get('/api/geocode').query({ q: 'Calle extra' }).set(auth);
    expect(bloqueada.status).toBe(429);
    expect(Number(bloqueada.headers['retry-after'])).toBeGreaterThan(0);
    // Otro usuario no se ve afectado
    const otro = await request(app).get('/api/geocode').query({ q: 'Calle extra' }).set('Authorization', `Bearer ${token()}`);
    expect(otro.status).toBe(200);
  });
});
