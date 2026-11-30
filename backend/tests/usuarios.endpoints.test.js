const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const usuariosService = require('../src/services/usuarios.service');
const ErrorApi = require('../src/utils/ErrorApi');

jest.mock('../src/services/usuarios.service');

const secret = process.env.JWT_SECRET || 'secreto_temporal_evently_2026';
const datosToken = { id: '507f1f77bcf86cd799439011', email: 'ana@mail.com', rol: 'user' };
const token = jwt.sign({ usuario: datosToken }, secret, { expiresIn: '1h' });
const auth = { Authorization: `Bearer ${token}` };

describe('Endpoints del usuario autenticado (/api/users/me)', () => {
  beforeEach(() => jest.clearAllMocks());

  test('todas las rutas exigen sesión', async () => {
    for (const ruta of ['/api/users/me', '/api/users/me/eventos', '/api/users/me/inscripciones']) {
      const res = await request(app).get(ruta);
      expect(res.status).toBe(401);
    }
    expect(usuariosService.obtenerPerfil).not.toHaveBeenCalled();
  });

  test('GET /api/users/me devuelve el perfil con los datos del token', async () => {
    usuariosService.obtenerPerfil.mockResolvedValue({ _id: datosToken.id, nombre: 'Ana', email: 'ana@mail.com' });

    const res = await request(app).get('/api/users/me').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.usuario.nombre).toBe('Ana');
    expect(usuariosService.obtenerPerfil).toHaveBeenCalledWith(expect.objectContaining({ id: datosToken.id }));
  });

  test('PUT /api/users/me actualiza el perfil y devuelve 200', async () => {
    usuariosService.editarPerfil.mockResolvedValue({ _id: datosToken.id, nombre: 'Ana María', nivel: 'avanzado' });

    const cambios = { nombre: 'Ana María', nivel: 'avanzado' };
    const res = await request(app).put('/api/users/me').set(auth).send(cambios);

    expect(res.status).toBe(200);
    expect(res.body.mensaje).toBe('Perfil actualizado correctamente');
    expect(res.body.usuario.nivel).toBe('avanzado');
    expect(usuariosService.editarPerfil).toHaveBeenCalledWith(cambios, expect.objectContaining({ id: datosToken.id }));
  });

  test('PUT /api/users/me devuelve 400 con detalles si los datos no son válidos', async () => {
    usuariosService.editarPerfil.mockRejectedValue(
      new ErrorApi(400, 'Los datos enviados no son válidos', { nivel: 'El nivel no es válido' })
    );

    const res = await request(app).put('/api/users/me').set(auth).send({ nivel: 'experto' });

    expect(res.status).toBe(400);
    expect(res.body.detalles).toHaveProperty('nivel');
  });

  test('GET /api/users/me/eventos devuelve los eventos organizados', async () => {
    usuariosService.listarEventosOrganizados.mockResolvedValue([{ _id: 'ev1', titulo: 'Mi pachanga' }]);

    const res = await request(app).get('/api/users/me/eventos').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.eventos).toHaveLength(1);
  });

  test('GET /api/users/me/inscripciones devuelve los eventos en los que participa', async () => {
    usuariosService.listarInscripciones.mockResolvedValue([]);

    const res = await request(app).get('/api/users/me/inscripciones').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.eventos).toEqual([]);
  });
});
