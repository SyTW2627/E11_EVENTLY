// Calendario mensual del perfil: los eventos que organizo y a los que me apunto aparecen en su día.
import type { Page } from '@playwright/test';
import { test, expect } from './utils/fixtures';
import { API, abrirSesion, cabeceraAuth, crearEventoPorApi, crearUsuarioAutenticado, idEjecucion, tituloE2E } from './utils/datos';
import { comprobarAccesibilidad } from './utils/accesibilidad';

const dos = (n: number) => String(n).padStart(2, '0');
const clave = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const nombreMes = (d: Date) => {
  const texto = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(d);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

// Fecha dentro de n días a una hora local concreta
function dentroDe(dias: number, hora: number, minutos = 0): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dias, hora, minutos);
}

// Abre el perfil y navega al mes de la fecha si no es el actual
async function abrirCalendarioEn(page: Page, fecha: Date) {
  await page.goto('/perfil');
  await expect(page.getByRole('heading', { name: 'Mi calendario' })).toBeVisible();
  const hoy = new Date();
  const meses = (fecha.getFullYear() - hoy.getFullYear()) * 12 + fecha.getMonth() - hoy.getMonth();
  for (let i = 0; i < meses; i++) await page.getByRole('button', { name: 'Mes siguiente' }).click();
  await expect(page.locator('#calendario-titulo')).toHaveText(nombreMes(fecha));
  await expect(page.locator('.calendario')).toHaveAttribute('aria-busy', 'false');
}

test.describe('Mi calendario', () => {
  test('crear un evento e inscribirse: aparece en el día correcto con el rol de cada uno', async ({ page, request, browser }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizadora Calendario');
    const jugador = await crearUsuarioAutenticado(request, 'Jugador Calendario');
    const titulo = tituloE2E('Pádel del calendario');
    // Pasado mañana a las 00:30 hora local: en UTC puede caer en el día anterior y no debe moverse
    const inicio = dentroDe(2, 0, 30);

    // La organizadora publica desde el formulario
    await abrirSesion(page, organizador);
    await page.goto('/eventos/nuevo');
    await page.getByLabel('Título del evento').fill(titulo);
    await page.getByLabel('Deporte').selectOption('padel');
    await page.getByLabel('Instalación').fill('Club de Pádel E2E');
    await page.getByLabel('Zona', { exact: true }).fill(`Calendario ${idEjecucion()}`);
    await page.getByLabel('Fecha').fill(clave(inicio));
    await page.getByLabel('Hora de inicio').fill('00:30');
    await page.getByLabel('Hora de fin').fill('02:00');
    await page.getByRole('button', { name: 'Publicar en el tablón' }).click();
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    const idEvento = page.url().split('/').pop()!;

    // El jugador se inscribe desde la ficha (otro contexto de navegador)
    const contextoJugador = await browser.newContext();
    const paginaJugador = await contextoJugador.newPage();
    await abrirSesion(paginaJugador, jugador);
    await paginaJugador.goto(`/eventos/${idEvento}`);
    await paginaJugador.getByRole('button', { name: 'Apuntarme' }).click();
    await expect(paginaJugador.getByText('Estás inscrito')).toBeVisible();

    // Calendario del jugador: el evento está en su día, como inscrito
    await abrirCalendarioEn(paginaJugador, inicio);
    const dia = paginaJugador.locator(`[role="gridcell"][data-dia="${clave(inicio)}"]`);
    await expect(dia).toHaveAccessibleName(/, 1 evento$/);
    await expect(dia.locator('.calendario__evento--inscrito')).toContainText('00:30');
    // El día anterior (donde caería si se usara la fecha UTC) está vacío de este evento
    const anterior = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() - 1);
    await expect(paginaJugador.locator(`[data-dia="${clave(anterior)}"]`)).not.toContainText(titulo.slice(0, 12));

    await dia.click();
    const detalle = paginaJugador.locator('app-calendario-dia');
    await expect(detalle.getByRole('link', { name: titulo })).toHaveAttribute('href', `/eventos/${idEvento}`);
    await expect(detalle).toContainText('Inscrito');
    await expect(detalle).toContainText('Club de Pádel E2E');
    await comprobarAccesibilidad(paginaJugador);
    await detalle.getByRole('link', { name: titulo }).click();
    await expect(paginaJugador).toHaveURL(new RegExp(`/eventos/${idEvento}$`));
    await contextoJugador.close();

    // Calendario de la organizadora: mismo día, como organizadora
    await abrirCalendarioEn(page, inicio);
    const diaOrganizadora = page.locator(`[role="gridcell"][data-dia="${clave(inicio)}"]`);
    await expect(diaOrganizadora.locator('.calendario__evento--organizador')).toBeVisible();
    await diaOrganizadora.click();
    await expect(page.locator('app-calendario-dia')).toContainText('Organizas');
  });

  test('los eventos cancelados no aparecen y al darse de baja desaparece', async ({ page, request }) => {
    const organizador = await crearUsuarioAutenticado(request);
    const jugador = await crearUsuarioAutenticado(request);
    const inicio = dentroDe(3, 18);
    const datos = { fechaInicio: inicio.toISOString(), fechaFin: new Date(inicio.getTime() + 3_600_000).toISOString() };
    const cancelado = await crearEventoPorApi(request, organizador, { titulo: tituloE2E('Cancelado'), ...datos });
    const baja = await crearEventoPorApi(request, organizador, { titulo: tituloE2E('Me daré de baja'), ...datos });
    for (const ev of [cancelado, baja]) {
      expect((await request.post(`${API}/events/${ev._id}/inscripcion`, { headers: cabeceraAuth(jugador.token) })).status()).toBe(201);
    }
    expect((await request.delete(`${API}/events/${cancelado._id}`, { headers: cabeceraAuth(organizador.token) })).status()).toBe(200);

    await abrirSesion(page, jugador);
    await abrirCalendarioEn(page, inicio);
    const dia = page.locator(`[data-dia="${clave(inicio)}"]`);
    await expect(dia).toHaveAccessibleName(/, 1 evento$/);
    await dia.click();
    await expect(page.locator('app-calendario-dia').getByRole('link')).toHaveText([baja.titulo]);

    expect((await request.delete(`${API}/events/${baja._id}/inscripcion`, { headers: cabeceraAuth(jugador.token) })).status()).toBe(200);
    await abrirCalendarioEn(page, inicio);
    await expect(page.locator(`[data-dia="${clave(inicio)}"]`)).toHaveAccessibleName(/sin eventos$/);
  });

  test('se maneja con el teclado: flechas, Enter y AvPág / RePág, y se anuncia el mes', async ({ page, request }) => {
    const usuario = await crearUsuarioAutenticado(request);
    await abrirSesion(page, usuario);
    await page.goto('/perfil');
    const hoy = new Date();
    const celdaHoy = page.locator(`[data-dia="${clave(hoy)}"]`);
    await expect(celdaHoy).toHaveAttribute('aria-current', 'date');
    await expect(celdaHoy).toHaveAttribute('tabindex', '0');

    await celdaHoy.focus();
    await page.keyboard.press('ArrowDown');
    const semanaQueViene = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 7);
    await expect(page.locator(`[data-dia="${clave(semanaQueViene)}"]`)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('app-calendario-dia h4')).toContainText(String(semanaQueViene.getDate()));

    await page.keyboard.press('PageDown');
    const mesSiguiente = new Date(semanaQueViene.getFullYear(), semanaQueViene.getMonth() + 1, 1);
    await expect(page.locator('#calendario-titulo')).toHaveText(nombreMes(mesSiguiente));
    await expect(page.locator('.calendario [aria-live="polite"]')).toContainText(nombreMes(mesSiguiente));
    await expect(page.locator('[role="gridcell"]:focus')).toHaveCount(1);
    await page.keyboard.press('PageUp');
    await expect(page.locator('#calendario-titulo')).toHaveText(nombreMes(hoy));

    await page.getByRole('button', { name: 'Mes siguiente' }).click();
    await page.getByRole('button', { name: 'Hoy' }).click();
    await expect(page.locator('#calendario-titulo')).toHaveText(nombreMes(hoy));
    await expect(page.getByText('No tienes eventos en este mes.')).toBeVisible();
  });

  test('en móvil la cuadrícula es compacta y el detalle queda debajo', async ({ page, request }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    const usuario = await crearUsuarioAutenticado(request);
    const inicio = dentroDe(1, 19);
    await crearEventoPorApi(request, usuario, { fechaInicio: inicio.toISOString(), fechaFin: new Date(inicio.getTime() + 3_600_000).toISOString() });
    await abrirSesion(page, usuario);
    await abrirCalendarioEn(page, inicio);
    const dia = page.locator(`[data-dia="${clave(inicio)}"]`);
    await expect(dia.locator('.calendario__evento-texto')).toBeHidden();
    await expect(dia.locator('.calendario__evento--organizador')).toBeVisible();
    await dia.click();
    const rejilla = await page.locator('[role="grid"]').boundingBox();
    const detalle = await page.locator('app-calendario-dia').boundingBox();
    expect(detalle!.y).toBeGreaterThan(rejilla!.y + rejilla!.height - 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await comprobarAccesibilidad(page);
  });
});
