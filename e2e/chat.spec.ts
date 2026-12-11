// Chat de la ficha del evento: tiempo real entre dos navegadores, permisos, borrado, solo lectura y
// respaldo por sondeo cuando no hay Socket.IO.
import type { Browser, Page } from '@playwright/test';
import { test, expect } from './utils/fixtures';
import { API, UsuarioPrueba, abrirSesion, cabeceraAuth, crearEventoPorApi, crearUsuarioAutenticado } from './utils/datos';
import { comprobarAccesibilidad } from './utils/accesibilidad';

// Abre la ficha con la sesión del usuario en un contexto de navegador propio
async function abrirFicha(browser: Browser, usuario: UsuarioPrueba, eventoId: string): Promise<Page> {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await abrirSesion(page, usuario);
  await page.goto(`/eventos/${eventoId}`);
  await expect(page.getByRole('heading', { name: 'Chat del evento' })).toBeVisible();
  return page;
}

const log = (page: Page) => page.getByRole('log', { name: 'Mensajes del chat' });
const campo = (page: Page) => page.getByLabel('Escribe un mensaje');

async function inscribir(request: import('@playwright/test').APIRequestContext, usuario: UsuarioPrueba, eventoId: string) {
  const res = await request.post(`${API}/events/${eventoId}/inscripcion`, { headers: cabeceraAuth(usuario.token) });
  expect(res.status()).toBe(201);
}

test.describe('Chat del evento', () => {
  test('A escribe y B lo ve sin recargar; B responde y A lo ve', async ({ browser, request }) => {
    const organizadora = await crearUsuarioAutenticado(request, 'Olga Organizadora');
    const jugador = await crearUsuarioAutenticado(request, 'Iker Inscrito');
    const evento = await crearEventoPorApi(request, organizadora);
    await inscribir(request, jugador, evento._id);

    const a = await abrirFicha(browser, organizadora, evento._id);
    const b = await abrirFicha(browser, jugador, evento._id);
    await expect(b.getByText('Sé el primero en escribir')).toBeVisible();

    // A envía con Enter; Mayús+Enter añade una línea
    await campo(a).fill('¿Quién lleva');
    await campo(a).press('Shift+Enter');
    await campo(a).pressSequentially('las palas?');
    await campo(a).press('Enter');
    await expect(campo(a)).toHaveValue('');

    const enB = log(b).locator('.burbuja').filter({ hasText: '¿Quién lleva' });
    await expect(enB).toBeVisible();
    await expect(enB.locator('.burbuja__texto')).toHaveText('¿Quién lleva\nlas palas?');
    await expect(enB).toContainText('Olga Organizadora');
    await expect(enB).toContainText('Organizador');

    await campo(b).fill('Yo llevo dos');
    await b.getByRole('button', { name: 'Enviar' }).click();
    await expect(log(a).locator('.burbuja').filter({ hasText: 'Yo llevo dos' })).toContainText('Iker Inscrito');
    // En la pantalla de B su mensaje aparece como propio
    await expect(log(b).locator('.burbuja--propia')).toContainText('Tú');

    await comprobarAccesibilidad(b);
    await a.context().close();
    await b.context().close();
  });

  test('quien no está inscrito ve el chat bloqueado; al inscribirse entra y al darse de baja lo pierde', async ({ browser, request }) => {
    const organizadora = await crearUsuarioAutenticado(request);
    const curioso = await crearUsuarioAutenticado(request, 'Ana Curiosa');
    const evento = await crearEventoPorApi(request, organizadora);
    await request.post(`${API}/events/${evento._id}/mensajes`, { headers: cabeceraAuth(organizadora.token), data: { texto: 'Mensaje privado del grupo' } });

    const page = await abrirFicha(browser, curioso, evento._id);
    await expect(page.getByText('Inscríbete para participar en el chat')).toBeVisible();
    await expect(page.getByText('Mensaje privado del grupo')).toHaveCount(0);
    await expect(campo(page)).toHaveCount(0);
    await comprobarAccesibilidad(page);

    // Inscribirse desde la ficha abre el chat
    await page.getByRole('button', { name: 'Apuntarme' }).click();
    await expect(log(page)).toContainText('Mensaje privado del grupo');

    // Darse de baja lo vuelve a bloquear
    await page.getByRole('button', { name: 'Darme de baja' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /dar(me)? de baja/i }).click();
    await expect(page.getByText('Inscríbete para participar en el chat')).toBeVisible();
    await expect(page.getByText('Mensaje privado del grupo')).toHaveCount(0);
    await page.context().close();
  });

  test('un mensaje borrado desaparece para todos y queda «Mensaje eliminado»', async ({ browser, request }) => {
    const organizadora = await crearUsuarioAutenticado(request, 'Olga');
    const jugador = await crearUsuarioAutenticado(request, 'Iker');
    const evento = await crearEventoPorApi(request, organizadora);
    await inscribir(request, jugador, evento._id);

    const a = await abrirFicha(browser, organizadora, evento._id);
    const b = await abrirFicha(browser, jugador, evento._id);
    await campo(b).fill('Me he equivocado de día');
    await campo(b).press('Enter');
    await expect(log(a)).toContainText('Me he equivocado de día');

    await b.getByRole('button', { name: 'Eliminar mensaje de ti' }).click();
    await b.getByRole('dialog').getByRole('button', { name: 'Sí, eliminar' }).click();
    await expect(log(b)).toContainText('Mensaje eliminado');
    await expect(log(a)).toContainText('Mensaje eliminado');
    await expect(log(a)).not.toContainText('Me he equivocado de día');
    await a.context().close();
    await b.context().close();
  });

  test('evento cancelado: el chat se puede leer pero no escribir', async ({ browser, request }) => {
    const organizadora = await crearUsuarioAutenticado(request);
    const jugador = await crearUsuarioAutenticado(request);
    const evento = await crearEventoPorApi(request, organizadora);
    await inscribir(request, jugador, evento._id);
    await request.post(`${API}/events/${evento._id}/mensajes`, { headers: cabeceraAuth(jugador.token), data: { texto: 'Antes de cancelar' } });

    const page = await abrirFicha(browser, jugador, evento._id);
    await expect(campo(page)).toBeVisible();
    // La organizadora cancela mientras el jugador tiene la ficha abierta: pasa a solo lectura al momento
    expect((await request.delete(`${API}/events/${evento._id}`, { headers: cabeceraAuth(organizadora.token) })).status()).toBe(200);
    await expect(page.getByText('El evento está cancelado: el chat es de solo lectura.')).toBeVisible();
    await expect(campo(page)).toHaveCount(0);
    await expect(log(page)).toContainText('Antes de cancelar');
    await page.context().close();
  });

  test('si Socket.IO no conecta, los mensajes llegan igualmente consultando la API', async ({ browser, request }) => {
    const organizadora = await crearUsuarioAutenticado(request, 'Olga');
    const jugador = await crearUsuarioAutenticado(request);
    const evento = await crearEventoPorApi(request, organizadora);
    await inscribir(request, jugador, evento._id);

    const contexto = await browser.newContext();
    const page = await contexto.newPage();
    // Se corta el tiempo real: ni WebSocket ni long-polling
    await page.routeWebSocket(/\/socket\.io\//, (ws) => ws.close());
    await page.route('**/socket.io/**', (ruta) => ruta.abort());
    await abrirSesion(page, jugador);
    await page.goto(`/eventos/${evento._id}`);
    await expect(page.getByRole('status').filter({ hasText: 'Reconectando…' })).toBeVisible();

    await request.post(`${API}/events/${evento._id}/mensajes`, { headers: cabeceraAuth(organizadora.token), data: { texto: 'Llega por sondeo' } });
    await expect(log(page)).toContainText('Llega por sondeo', { timeout: 15_000 });

    // Y se puede escribir: la API REST no depende del socket
    await campo(page).fill('Te leo');
    await campo(page).press('Enter');
    await expect(log(page).locator('.burbuja--propia')).toContainText('Te leo');
    await contexto.close();
  });
});
