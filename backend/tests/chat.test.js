// Chat de los eventos: permisos, validaciones, límite de frecuencia, borrado y tiempo real.
// Usa una MongoDB en memoria (mongodb-memory-server) para comprobar los permisos contra datos reales.
const http = require('http');
const os = require('os');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: conectarCliente } = require('socket.io-client');
const app = require('../src/app');
const Usuario = require('../src/models/Usuario');
const Evento = require('../src/models/Evento');
const Mensaje = require('../src/models/Mensaje');
const tiempoReal = require('../src/realtime/chat.socket');
const { limitadorMensajes, sanearTexto } = require('../src/services/chat.service');
const { jwtSecret } = require('../src/config/env');

jest.setTimeout(30_000);

let mongo;
let servidor;
let urlSocket;
let organizador;
let inscrito;
let ajeno;
let evento;

const token = (u) => jwt.sign({ usuario: { id: String(u._id), email: u.email, rol: 'user' } }, jwtSecret, { expiresIn: '1h' });
const auth = (u) => ({ Authorization: `Bearer ${token(u)}` });
const ruta = (ev = evento, extra = '') => `/api/events/${ev._id}/mensajes${extra}`;

async function crearUsuario(nombre) {
  return Usuario.create({ nombre, email: `${nombre.toLowerCase()}@chat.test`, passwordHash: 'x' });
}

async function crearEvento(cambios = {}) {
  const inicio = new Date(Date.now() + 86_400_000);
  return Evento.create({
    titulo: 'Partido con chat',
    disciplina: 'padel',
    ubicacion: { instalacion: 'Club', zona: 'La Laguna' },
    fechaInicio: inicio,
    fechaFin: new Date(inicio.getTime() + 3_600_000),
    aforoMin: 2,
    aforoMax: 4,
    organizador: organizador._id,
    inscritos: [{ usuario: organizador._id }, { usuario: inscrito._id }],
    ...cambios,
  });
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  // El driver de MongoDB 7.8 carga «os» con import() dinámico, que el sandbox de Jest no admite sin
  // --experimental-vm-modules; se le pasa el módulo directamente.
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os } });
  await Mensaje.init();
  servidor = http.createServer(app);
  tiempoReal.iniciar(servidor);
  await new Promise((r) => servidor.listen(0, r));
  urlSocket = `http://127.0.0.1:${servidor.address().port}`;
}, 120_000);

afterAll(async () => {
  await tiempoReal.cerrar(); // cierra también el servidor HTTP
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

beforeEach(async () => {
  await Promise.all([Usuario.deleteMany({}), Evento.deleteMany({}), Mensaje.deleteMany({})]);
  limitadorMensajes.reiniciar();
  organizador = await crearUsuario('Olga');
  inscrito = await crearUsuario('Iker');
  ajeno = await crearUsuario('Ana');
  evento = await crearEvento();
});

describe('Permisos del chat', () => {
  test('sin sesión responde 401 en las tres operaciones', async () => {
    expect((await request(app).get(ruta())).status).toBe(401);
    expect((await request(app).post(ruta()).send({ texto: 'hola' })).status).toBe(401);
    expect((await request(app).delete(ruta(evento, '/507f1f77bcf86cd799439011'))).status).toBe(401);
  });

  test('un usuario no inscrito recibe 403 al leer, escribir y borrar', async () => {
    const res = await request(app).get(ruta()).set(auth(ajeno));
    expect(res.status).toBe(403);
    expect(res.body.mensaje).toBe('Inscríbete en el evento para participar en el chat');
    expect((await request(app).post(ruta()).set(auth(ajeno)).send({ texto: 'hola' })).status).toBe(403);
    const m = await Mensaje.create({ evento: evento._id, autor: inscrito._id, texto: 'mío' });
    expect((await request(app).delete(ruta(evento, `/${m._id}`)).set(auth(ajeno))).status).toBe(403);
    expect(await Mensaje.countDocuments()).toBe(1);
  });

  test('el organizador y los inscritos leen y escriben', async () => {
    const a = await request(app).post(ruta()).set(auth(organizador)).send({ texto: 'Bienvenidos' });
    expect(a.status).toBe(201);
    expect(a.body.mensaje).toMatchObject({ texto: 'Bienvenidos', esOrganizador: true, borrado: false, autor: { nombre: 'Olga' } });
    const b = await request(app).post(ruta()).set(auth(inscrito)).send({ texto: 'Gracias' });
    expect(b.status).toBe(201);
    expect(b.body.mensaje.esOrganizador).toBe(false);

    const lista = await request(app).get(ruta()).set(auth(inscrito));
    expect(lista.status).toBe(200);
    expect(lista.body).toMatchObject({ rol: 'inscrito', soloLectura: false, hayMas: false, cursor: null });
    expect(lista.body.mensajes.map((m) => m.texto)).toEqual(['Gracias', 'Bienvenidos']);
    // Del autor solo se expone id y nombre
    expect(Object.keys(lista.body.mensajes[0].autor).sort()).toEqual(['_id', 'nombre']);
  });

  test('al darse de baja pierde el acceso (403)', async () => {
    expect((await request(app).get(ruta()).set(auth(inscrito))).status).toBe(200);
    const baja = await request(app).delete(`/api/events/${evento._id}/inscripcion`).set(auth(inscrito));
    expect(baja.status).toBe(200);
    expect((await request(app).get(ruta()).set(auth(inscrito))).status).toBe(403);
    expect((await request(app).post(ruta()).set(auth(inscrito)).send({ texto: 'sigo aquí' })).status).toBe(403);
  });

  test('evento cancelado: se lee pero no se escribe (409); el organizador puede moderar', async () => {
    const m = await Mensaje.create({ evento: evento._id, autor: inscrito._id, texto: 'antes de cancelar' });
    expect((await request(app).delete(`/api/events/${evento._id}`).set(auth(organizador))).status).toBe(200);

    const lista = await request(app).get(ruta()).set(auth(inscrito));
    expect(lista.status).toBe(200);
    expect(lista.body.soloLectura).toBe(true);
    expect(lista.body.motivoSoloLectura).toMatch(/cancelado/);
    const post = await request(app).post(ruta()).set(auth(organizador)).send({ texto: 'hola' });
    expect(post.status).toBe(409);
    expect((await request(app).delete(ruta(evento, `/${m._id}`)).set(auth(organizador))).status).toBe(200);
  });

  test('evento terminado: solo lectura', async () => {
    await Evento.updateOne({ _id: evento._id }, { fechaInicio: new Date(Date.now() - 7_200_000), fechaFin: new Date(Date.now() - 3_600_000) });
    const lista = await request(app).get(ruta()).set(auth(inscrito));
    expect(lista.body).toMatchObject({ soloLectura: true });
    expect(lista.body.motivoSoloLectura).toMatch(/terminado/);
    expect((await request(app).post(ruta()).set(auth(inscrito)).send({ texto: 'hola' })).status).toBe(409);
  });

  test('ids mal formados → 400 y evento inexistente → 404', async () => {
    expect((await request(app).get('/api/events/no-es-un-id/mensajes').set(auth(inscrito))).status).toBe(400);
    expect((await request(app).get('/api/events/507f1f77bcf86cd799439099/mensajes').set(auth(inscrito))).status).toBe(404);
    expect((await request(app).get(ruta(evento, '?antes=xyz')).set(auth(inscrito))).status).toBe(400);
    expect((await request(app).delete(ruta(evento, '/xyz')).set(auth(inscrito))).status).toBe(400);
  });
});

describe('Validación del texto', () => {
  test.each([
    [{}, 'El mensaje debe ser un texto'],
    [{ texto: 42 }, 'El mensaje debe ser un texto'],
    [{ texto: '' }, 'El mensaje no puede estar vacío'],
    [{ texto: '   \n\n  ' }, 'El mensaje no puede estar vacío'],
    [{ texto: 'a'.repeat(501) }, 'El mensaje no puede superar los 500 caracteres'],
  ])('%j → 400', async (cuerpo, mensaje) => {
    const res = await request(app).post(ruta()).set(auth(inscrito)).send(cuerpo);
    expect(res.status).toBe(400);
    expect(res.body.mensaje).toBe(mensaje);
  });

  test('acepta exactamente 500 caracteres (también con caracteres fuera del BMP)', async () => {
    expect((await request(app).post(ruta()).set(auth(inscrito)).send({ texto: 'a'.repeat(500) })).status).toBe(201);
    expect((await request(app).post(ruta()).set(auth(inscrito)).send({ texto: '𝄞'.repeat(500) })).status).toBe(201);
  });

  test('sanea el texto: controles, bidi, saltos de línea; el HTML se guarda como texto', () => {
    expect(sanearTexto('  hola\r\nmundo  ')).toBe('hola\nmundo');
    expect(sanearTexto('a\n\n\n\n\nb')).toBe('a\n\nb');
    expect(sanearTexto('pago‮txt.exe\u0007')).toBe('pagotxt.exe');
    expect(sanearTexto('<img src=x onerror=alert(1)>')).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('Límite de frecuencia', () => {
  test('el mensaje 11 en un minuto responde 429 con Retry-After; los inválidos no gastan cupo', async () => {
    for (let i = 0; i < 3; i++) await request(app).post(ruta()).set(auth(inscrito)).send({ texto: '' });
    for (let i = 0; i < 10; i++) {
      expect((await request(app).post(ruta()).set(auth(inscrito)).send({ texto: `m${i}` })).status).toBe(201);
    }
    const res = await request(app).post(ruta()).set(auth(inscrito)).send({ texto: 'uno más' });
    expect(res.status).toBe(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(res.body.mensaje).toMatch(/muy rápido/);
    // Otro usuario no se ve afectado
    expect((await request(app).post(ruta()).set(auth(organizador)).send({ texto: 'hola' })).status).toBe(201);
  });
});

describe('Paginación', () => {
  test('cursor hacia atrás: de los más recientes a los más antiguos sin repetir', async () => {
    for (let i = 1; i <= 25; i++) await Mensaje.create({ evento: evento._id, autor: inscrito._id, texto: `m${i}` });
    const p1 = await request(app).get(ruta(evento, '?limite=10')).set(auth(inscrito));
    expect(p1.body.mensajes.map((m) => m.texto)).toEqual(Array.from({ length: 10 }, (_, i) => `m${25 - i}`));
    expect(p1.body.hayMas).toBe(true);
    const p2 = await request(app).get(ruta(evento, `?limite=10&antes=${p1.body.cursor}`)).set(auth(inscrito));
    expect(p2.body.mensajes[0].texto).toBe('m15');
    const p3 = await request(app).get(ruta(evento, `?limite=10&antes=${p2.body.cursor}`)).set(auth(inscrito));
    expect(p3.body.mensajes.map((m) => m.texto)).toEqual(['m5', 'm4', 'm3', 'm2', 'm1']);
    expect(p3.body).toMatchObject({ hayMas: false, cursor: null });
  });

  test('límite por defecto 20 y máximo 50', async () => {
    await Mensaje.insertMany(Array.from({ length: 60 }, (_, i) => ({ evento: evento._id, autor: inscrito._id, texto: `m${i}` })));
    expect((await request(app).get(ruta()).set(auth(inscrito))).body.mensajes).toHaveLength(20);
    expect((await request(app).get(ruta(evento, '?limite=500')).set(auth(inscrito))).body.mensajes).toHaveLength(50);
    expect((await request(app).get(ruta(evento, '?limite=0')).set(auth(inscrito))).status).toBe(400);
  });
});

describe('Borrado', () => {
  test('el autor borra el suyo; otro inscrito no; el organizador cualquiera', async () => {
    const otro = await crearUsuario('Otro');
    await Evento.updateOne({ _id: evento._id }, { $push: { inscritos: { usuario: otro._id } } });
    const m1 = await Mensaje.create({ evento: evento._id, autor: inscrito._id, texto: 'uno' });
    const m2 = await Mensaje.create({ evento: evento._id, autor: inscrito._id, texto: 'dos' });

    expect((await request(app).delete(ruta(evento, `/${m1._id}`)).set(auth(otro))).status).toBe(403);
    expect((await request(app).delete(ruta(evento, `/${m1._id}`)).set(auth(inscrito))).status).toBe(200);
    expect((await request(app).delete(ruta(evento, `/${m2._id}`)).set(auth(organizador))).status).toBe(200);
    // Ya borrado → 404
    expect((await request(app).delete(ruta(evento, `/${m1._id}`)).set(auth(inscrito))).status).toBe(404);

    const lista = await request(app).get(ruta()).set(auth(inscrito));
    expect(lista.body.mensajes).toEqual([
      expect.objectContaining({ _id: String(m2._id), borrado: true, texto: null }),
      expect.objectContaining({ _id: String(m1._id), borrado: true, texto: null }),
    ]);
    // Borrado lógico: el documento sigue en la colección
    expect(await Mensaje.findById(m2._id).lean()).toMatchObject({ borrado: true, borradoPor: organizador._id });
  });

  test('un mensaje de otro evento no se puede borrar desde este (404)', async () => {
    const otroEvento = await crearEvento();
    const m = await Mensaje.create({ evento: otroEvento._id, autor: inscrito._id, texto: 'otro' });
    expect((await request(app).delete(ruta(evento, `/${m._id}`)).set(auth(organizador))).status).toBe(404);
  });
});

describe('Tiempo real (Socket.IO)', () => {
  const clientes = [];
  const conectar = (tk) => {
    const cliente = conectarCliente(urlSocket, { auth: tk === undefined ? {} : { token: tk }, transports: ['websocket'], reconnection: false });
    clientes.push(cliente);
    return cliente;
  };
  const esperar = (cliente, evento) => new Promise((resolve) => cliente.once(evento, resolve));
  const unirse = (cliente, id = String(evento._id)) => new Promise((resolve) => cliente.emit('chat:unirse', { eventoId: id }, resolve));

  afterEach(() => clientes.splice(0).forEach((c) => c.disconnect()));

  test('sin token o con un token inválido no se puede conectar', async () => {
    const sinToken = await esperar(conectar(), 'connect_error');
    expect(sinToken.message).toBe('Se requiere token de autenticación');
    const malo = await esperar(conectar('no-vale'), 'connect_error');
    expect(malo.message).toMatch(/Token inválido/);
  });

  test('un no inscrito no puede unirse a la sala', async () => {
    const cliente = conectar(token(ajeno));
    await esperar(cliente, 'connect');
    expect(await unirse(cliente)).toEqual({ ok: false, status: 403, mensaje: 'Inscríbete en el evento para participar en el chat' });
  });

  test('los participantes reciben los mensajes nuevos y los borrados sin recargar', async () => {
    const cliente = conectar(token(inscrito));
    await esperar(cliente, 'connect');
    expect(await unirse(cliente)).toEqual({ ok: true, rol: 'inscrito', soloLectura: false });

    const llega = esperar(cliente, 'chat:mensaje');
    const post = await request(app).post(ruta()).set(auth(organizador)).send({ texto: 'En directo' });
    const recibido = await llega;
    expect(recibido).toMatchObject({ _id: post.body.mensaje._id, texto: 'En directo', esOrganizador: true });

    const borrado = esperar(cliente, 'chat:borrado');
    await request(app).delete(ruta(evento, `/${post.body.mensaje._id}`)).set(auth(organizador));
    expect(await borrado).toEqual({ _id: post.body.mensaje._id, evento: String(evento._id) });
  });

  test('al darse de baja se le saca de la sala y deja de recibir mensajes', async () => {
    const cliente = conectar(token(inscrito));
    await esperar(cliente, 'connect');
    await unirse(cliente);
    const recibidos = [];
    cliente.on('chat:mensaje', (m) => recibidos.push(m));

    const expulsado = esperar(cliente, 'chat:expulsado');
    await request(app).delete(`/api/events/${evento._id}/inscripcion`).set(auth(inscrito));
    expect(await expulsado).toEqual({ evento: String(evento._id) });

    await request(app).post(ruta()).set(auth(organizador)).send({ texto: 'ya no lo ves' });
    await new Promise((r) => setTimeout(r, 200));
    expect(recibidos).toEqual([]);
  });

  test('al cancelar el evento se avisa de que el chat pasa a solo lectura', async () => {
    const cliente = conectar(token(inscrito));
    await esperar(cliente, 'connect');
    await unirse(cliente);
    const estado = esperar(cliente, 'chat:estado');
    await request(app).delete(`/api/events/${evento._id}`).set(auth(organizador));
    expect(await estado).toMatchObject({ evento: String(evento._id), soloLectura: true });
  });
});
