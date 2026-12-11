// Calendario del perfil: rango de la cuadrícula mensual, consulta y endpoint.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { rangoCuadricula } = require('../src/utils/calendario');
const ErrorApi = require('../src/utils/ErrorApi');
const Evento = require('../src/models/Evento');
const Usuario = require('../src/models/Usuario');

const iso = (fecha) => fecha.toISOString().slice(0, 10);

describe('rangoCuadricula', () => {
  test('diciembre de 2026: empieza el lunes 30 de noviembre y acaba el domingo 3 de enero', () => {
    const r = rangoCuadricula('2026-12');
    expect(r.mes).toBe('2026-12');
    expect(iso(r.inicioCuadricula)).toBe('2026-11-30');
    expect(iso(r.finCuadricula)).toBe('2027-01-04'); // exclusivo
    // Un día de margen por cada lado para cualquier zona horaria
    expect(iso(r.desde)).toBe('2026-11-29');
    expect(iso(r.hasta)).toBe('2027-01-05');
  });

  test('febrero de 2021 empieza en lunes y tiene 28 días: cuatro semanas exactas', () => {
    const r = rangoCuadricula('2021-02');
    expect(iso(r.inicioCuadricula)).toBe('2021-02-01');
    expect(iso(r.finCuadricula)).toBe('2021-03-01');
    expect((r.finCuadricula - r.inicioCuadricula) / 86_400_000).toBe(28);
  });

  test('febrero bisiesto de 2024 (29 días, empieza en jueves)', () => {
    const r = rangoCuadricula('2024-02');
    expect(iso(r.inicioCuadricula)).toBe('2024-01-29');
    expect(iso(r.finCuadricula)).toBe('2024-03-04');
  });

  test('un mes que acaba en domingo no añade otra semana (mayo de 2026)', () => {
    const r = rangoCuadricula('2026-05');
    expect(iso(r.finCuadricula)).toBe('2026-06-01');
  });

  test.each([undefined, '', '2026-13', '2026-1', '26-12', '2026/12', 'diciembre', '1969-12', '2101-01'])(
    'rechaza %p con un 400 en mes',
    (mes) => {
      expect.assertions(3);
      try {
        rangoCuadricula(mes);
      } catch (err) {
        expect(err).toBeInstanceOf(ErrorApi);
        expect(err.status).toBe(400);
        expect(err.detalles).toHaveProperty('mes');
      }
    }
  );
});

describe('GET /api/users/me/calendario', () => {
  const app = require('../src/app');
  const secret = process.env.JWT_SECRET || 'secreto_temporal_evently_2026';
  const yo = new mongoose.Types.ObjectId();
  const otro = new mongoose.Types.ObjectId();
  const auth = { Authorization: `Bearer ${jwt.sign({ usuario: { id: String(yo), email: 'yo@mail.com' } }, secret)}` };
  let consulta;

  // Simula la cadena find().select().sort().limit().lean() de Mongoose
  const simularFind = (resultado) => {
    const cadena = { select: jest.fn(), sort: jest.fn(), limit: jest.fn(), lean: jest.fn().mockResolvedValue(resultado) };
    cadena.select.mockReturnValue(cadena);
    cadena.sort.mockReturnValue(cadena);
    cadena.limit.mockReturnValue(cadena);
    return jest.spyOn(Evento, 'find').mockImplementation((filtro) => {
      consulta = filtro;
      return cadena;
    });
  };

  beforeEach(() => {
    jest.spyOn(Usuario, 'findById').mockReturnValue({ select: jest.fn().mockResolvedValue({ _id: yo, nombre: 'Yo' }) });
  });

  afterEach(() => jest.restoreAllMocks());

  test('exige sesión', async () => {
    const res = await request(require('../src/app')).get('/api/users/me/calendario?mes=2026-12');
    expect(res.status).toBe(401);
  });

  test('devuelve los eventos del mes con el rol del usuario y filtra cancelados y ajenos en la consulta', async () => {
    simularFind([
      { _id: 'e1', titulo: 'Organizo', disciplina: 'padel', ubicacion: { instalacion: 'Pista', zona: 'La Laguna' }, fechaInicio: new Date('2026-12-15T18:00:00Z'), fechaFin: new Date('2099-12-15T19:00:00Z'), organizador: yo },
      { _id: 'e2', titulo: 'Me apunté', disciplina: 'futbol', ubicacion: { instalacion: 'Campo', zona: 'Santa Cruz' }, fechaInicio: new Date('2026-12-20T10:00:00Z'), fechaFin: new Date('2000-01-01T00:00:00Z'), organizador: otro },
    ]);
    const res = await request(app).get('/api/users/me/calendario?mes=2026-12').set(auth);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ mes: '2026-12', desde: '2026-11-29T00:00:00.000Z', hasta: '2027-01-05T00:00:00.000Z' });
    expect(res.body.eventos).toEqual([
      expect.objectContaining({ _id: 'e1', rol: 'organizador', finalizado: false, ubicacion: { instalacion: 'Pista', zona: 'La Laguna' } }),
      expect.objectContaining({ _id: 'e2', rol: 'inscrito', finalizado: true }),
    ]);
    expect(consulta.estado).toEqual({ $ne: 'cancelado' });
    expect(consulta.fechaInicio).toEqual({ $gte: new Date('2026-11-29T00:00:00Z'), $lt: new Date('2027-01-05T00:00:00Z') });
    expect(consulta.$or).toEqual([{ organizador: yo }, { 'inscritos.usuario': yo }]);
  });

  test('un mes mal formado responde 400 sin consultar la base de datos', async () => {
    const find = simularFind([]);
    const res = await request(app).get('/api/users/me/calendario?mes=2026-13').set(auth);
    expect(res.status).toBe(400);
    expect(res.body.detalles).toHaveProperty('mes');
    expect(find).not.toHaveBeenCalled();
  });
});
