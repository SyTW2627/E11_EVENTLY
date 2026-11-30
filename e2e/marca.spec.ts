import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { abrirSesion, crearUsuarioAutenticado } from './utils/datos';

// Identidad visual: favicons, manifest y metadatos responden y no quedan emojis en la interfaz.

test('los iconos, el manifest y la imagen Open Graph enlazados en index.html responden 200', async ({ page, request }) => {
  await page.goto('/eventos');

  const enlaces = await page.locator('head link[rel="icon"], head link[rel="apple-touch-icon"], head link[rel="manifest"]').evaluateAll(
    (els) => els.map((el) => (el as HTMLLinkElement).href)
  );
  const ogImagen = await page.locator('head meta[property="og:image"]').getAttribute('content');
  expect(enlaces.length).toBeGreaterThanOrEqual(6);
  expect(ogImagen).toBe('/og-image.png');

  for (const url of [...enlaces, new URL(ogImagen!, page.url()).href]) {
    const respuesta = await request.get(url);
    expect(respuesta.status(), url).toBe(200);
  }

  await expect(page.locator('head link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute('href', 'favicon.svg');
  await expect(page.locator('head meta[name="theme-color"][media*="light"]')).toHaveAttribute('content', '#0b5d3b');
  await expect(page.locator('head meta[name="theme-color"][media*="dark"]')).toHaveAttribute('content', '#0f1512');
  await expect(page.locator('head meta[property="og:title"]')).toHaveAttribute('content', /Evently/);
});

test('el manifest declara nombre, colores e iconos que existen', async ({ request, baseURL }) => {
  const manifest = await (await request.get('/site.webmanifest')).json();
  expect(manifest.short_name).toBe('Evently');
  expect(manifest.theme_color).toBe('#0b5d3b');
  const tamanos = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(tamanos).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icono of manifest.icons) {
    expect((await request.get(new URL(icono.src, baseURL).href)).status(), icono.src).toBe(200);
  }
});

test('el favicon SVG trae variante para modo oscuro y los logos de marca se sirven', async ({ request }) => {
  const favicon = await (await request.get('/favicon.svg')).text();
  expect(favicon).toContain('prefers-color-scheme: dark');
  for (const logo of ['logo.svg', 'logo-mark.svg', 'logo-mono.svg']) {
    const respuesta = await request.get(`/brand/${logo}`);
    expect(respuesta.status(), logo).toBe(200);
    expect(respuesta.headers()['content-type']).toContain('image/svg+xml');
  }
});

test('la cabecera muestra el logotipo y el enlace activo marcado', async ({ page }) => {
  await page.goto('/eventos');
  const marca = page.getByRole('link', { name: 'Evently, ir al tablón de eventos' }).first();
  await expect(marca.locator('app-logo svg')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Tablón' })).toHaveAttribute('aria-current', 'page');
});

// Emojis con presentación gráfica, selector de variación y símbolos dingbat (☀-➿)
const EMOJI = /[\p{Emoji_Presentation}\u{FE0F}\u{2600}-\u{27BF}]/u;

test('no quedan emojis en el código del frontend', () => {
  const raiz = join(__dirname, '..', 'frontend', 'src');
  const conEmoji: string[] = [];
  const recorrer = (dir: string) => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (/\.(ts|html|scss|css)$/.test(nombre) && EMOJI.test(readFileSync(ruta, 'utf8'))) conEmoji.push(ruta);
    }
  };
  recorrer(raiz);
  expect(conEmoji).toEqual([]);
});

test('no se muestran emojis en las pantallas públicas', async ({ page }) => {
  for (const ruta of ['/eventos', '/login', '/registro', '/ruta-que-no-existe']) {
    await page.goto(ruta);
    await page.waitForLoadState('networkidle');
    expect(await page.locator('body').innerText(), ruta).not.toMatch(EMOJI);
  }
});

test.describe('modo oscuro', () => {
  test.use({ colorScheme: 'dark' });

  test('con el sistema en oscuro la web usa la paleta oscura', async ({ page }) => {
    await page.goto('/eventos');
    const fondo = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const esquema = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
    expect(fondo).toBe('rgb(15, 21, 18)');
    expect(esquema).toBe('dark');
  });
});

test('con el sistema en claro la web mantiene la paleta clara', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/eventos');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(244, 246, 242)');
});

const fondoPagina = (page: import('@playwright/test').Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const OSCURO = 'rgb(15, 21, 18)';
const CLARO = 'rgb(244, 246, 242)';

test('desde el perfil se elige el modo oscuro y se mantiene al recargar y al navegar', async ({ page, request }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  const usuario = await crearUsuarioAutenticado(request, 'Tema E2E');
  await abrirSesion(page, usuario);
  await page.goto('/perfil');

  const apariencia = page.getByRole('group', { name: 'Apariencia' });
  await expect(apariencia.getByRole('radio', { name: 'Automático' })).toBeChecked();
  await apariencia.getByText('Oscuro', { exact: true }).click();
  await expect(apariencia.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
  expect(await fondoPagina(page)).toBe(OSCURO);

  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset['tema'])).toBe('oscuro');
  expect(await fondoPagina(page)).toBe(OSCURO);
  await page.goto('/eventos');
  expect(await fondoPagina(page)).toBe(OSCURO);
});

test('«Claro» se impone aunque el sistema esté en oscuro y «Automático» vuelve a seguirlo', async ({ page, request }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  const usuario = await crearUsuarioAutenticado(request, 'Tema E2E');
  await abrirSesion(page, usuario);
  await page.goto('/perfil');
  expect(await fondoPagina(page)).toBe(OSCURO);

  const apariencia = page.getByRole('group', { name: 'Apariencia' });
  await apariencia.getByText('Claro', { exact: true }).click();
  expect(await fondoPagina(page)).toBe(CLARO);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light');

  await apariencia.getByText('Automático', { exact: true }).click();
  expect(await fondoPagina(page)).toBe(OSCURO);
  expect(await page.evaluate(() => localStorage.getItem('evently_tema'))).toBeNull();
});
