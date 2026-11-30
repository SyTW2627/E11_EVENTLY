// Tests E2E de la API del usuario autenticado y de los casos límite de eventos.
import { test, expect } from './utils/fixtures';
import { API, cabeceraAuth, crearEventoPorApi, crearUsuarioAutenticado, datosEvento } from './utils/datos';
import { Evento } from './utils/bd';

test.describe('API de usuario (/api/users/me)', () => {
  test('perfil, edición y listados de eventos organizados e inscripciones', async ({ request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const jugador = await crearUsuarioAutenticado(request, 'Jugador E2E');
    const evento = await crearEventoPorApi(request, organizador);
    await request.post(`${API}/events/${evento._id}/inscripcion`, { headers: cabeceraAuth(jugador.token) });

    const perfil = await request.get(`${API}/users/me`, { headers: cabeceraAuth(jugador.token) });
    expect(perfil.status()).toBe(200);
    const cuerpo = await perfil.text();
    expect(JSON.parse(cuerpo).usuario.email).toBe(jugador.email);
    expect(cuerpo).not.toContain('passwordHash');

    const editado = await request.put(`${API}/users/me`, {
      headers: cabeceraAuth(jugador.token),
      data: { nivel: 'avanzado', preferencias: { disciplinas: ['padel'], zona: 'La Laguna' }, email: 'no@cambia.test' },
    });
    expect(editado.status()).toBe(200);
    const { usuario } = await editado.json();
    expect(usuario.nivel).toBe('avanzado');
    expect(usuario.preferencias.disciplinas).toEqual(['padel']);
    expect(usuario.email).toBe(jugador.email);

    const invalido = await request.put(`${API}/users/me`, { headers: cabeceraAuth(jugador.token), data: { nivel: 'experto' } });
    expect(invalido.status()).toBe(400);
    expect((await invalido.json()).detalles).toHaveProperty('nivel');

    const organizados = await (await request.get(`${API}/users/me/eventos`, { headers: cabeceraAuth(organizador.token) })).json();
    expect(organizados.eventos.map((e: { _id: string }) => e._id)).toContain(evento._id);

    const inscripciones = await (await request.get(`${API}/users/me/inscripciones`, { headers: cabeceraAuth(jugador.token) })).json();
    expect(inscripciones.eventos.map((e: { _id: string }) => e._id)).toContain(evento._id);

    // El organizador no ve su propio evento como inscripción
    const delOrganizador = await (await request.get(`${API}/users/me/inscripciones`, { headers: cabeceraAuth(organizador.token) })).json();
    expect(delOrganizador.eventos.map((e: { _id: string }) => e._id)).not.toContain(evento._id);
  });

  test('sin token responde 401', async ({ request }) => {
    expect((await request.get(`${API}/users/me`)).status()).toBe(401);
  });
});

test.describe('Casos límite de eventos', () => {
  test('el tablón es público, sin sesión no se puede inscribir y no admite fechas pasadas', async ({ request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const evento = await crearEventoPorApi(request, organizador);

    expect((await request.get(`${API}/events/${evento._id}`)).status()).toBe(200);
    expect((await request.post(`${API}/events/${evento._id}/inscripcion`)).status()).toBe(401);

    const ayer = Date.now() - 24 * 60 * 60 * 1000;
    const pasado = await request.post(`${API}/events`, {
      headers: cabeceraAuth(organizador.token),
      data: datosEvento({ fechaInicio: new Date(ayer).toISOString(), fechaFin: new Date(ayer + 3_600_000).toISOString() }),
    });
    expect(pasado.status()).toBe(400);
    expect((await pasado.json()).detalles).toHaveProperty('fechaInicio');
  });

  test('un evento terminado no admite inscripciones y sale del tablón', async ({ request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const jugador = await crearUsuarioAutenticado(request, 'Jugador E2E');
    const evento = await crearEventoPorApi(request, organizador);
    // Se lleva el evento al pasado directamente en la base de datos
    const hace = Date.now() - 2 * 60 * 60 * 1000;
    await Evento.updateOne({ _id: evento._id }, { fechaInicio: new Date(hace), fechaFin: new Date(hace + 3_600_000) });

    const inscripcion = await request.post(`${API}/events/${evento._id}/inscripcion`, { headers: cabeceraAuth(jugador.token) });
    expect(inscripcion.status()).toBe(409);
    expect((await inscripcion.json()).mensaje).toBe('No te puedes inscribir en un evento que ya ha terminado');

    const detalle = await (await request.get(`${API}/events/${evento._id}`)).json();
    expect(detalle.evento.finalizado).toBe(true);

    const listado = await (await request.get(`${API}/events?q=${encodeURIComponent(evento.titulo)}`)).json();
    expect(listado.eventos).toHaveLength(0);
  });

  test('búsqueda por texto y filtro por nivel', async ({ request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const avanzado = await crearEventoPorApi(request, organizador, { nivel: 'avanzado' });
    const paraTodos = await crearEventoPorApi(request, organizador, { nivel: 'todos' });

    const porTexto = await (await request.get(`${API}/events?q=${encodeURIComponent(avanzado.titulo)}`)).json();
    expect(porTexto.eventos.map((e: { _id: string }) => e._id)).toEqual([avanzado._id]);

    const principiantes = await (await request.get(`${API}/events?nivel=principiante&limit=50&q=${encodeURIComponent('[E2E]')}`)).json();
    const ids = principiantes.eventos.map((e: { _id: string }) => e._id);
    expect(ids).toContain(paraTodos._id);
    expect(ids).not.toContain(avanzado._id);
  });
});
