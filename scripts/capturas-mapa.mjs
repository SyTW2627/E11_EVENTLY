// Capturas del mapa de eventos (tablón, ficha y formulario) en escritorio y móvil, claro y oscuro.
// Requisitos: MongoDB, backend y frontend en marcha y datos de demo (cd backend && npm run seed).
// Uso: node scripts/capturas-mapa.mjs [carpeta-de-salida]   (por defecto docs/capturas/mapa)
// Las teselas se descargan de OpenStreetMap y la búsqueda usa Nominatim a través de /api/geocode.
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const WEB = process.env.WEB_URL ?? 'http://localhost:4200';
const API = process.env.API_URL ?? 'http://localhost:3000/api';
const SALIDA = process.argv[2] ?? 'docs/capturas/mapa';
const PASSWORD = process.env.SEED_PASSWORD ?? 'evently-demo';

const login = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'lucia@demo.evently.test', password: PASSWORD }),
});
if (!login.ok) throw new Error('No se pudo iniciar sesión con el usuario de demo. ¿Has ejecutado npm run seed?');
const { token, usuario } = await login.json();
const { eventos } = await (await fetch(`${API}/events?limit=50`)).json();
const conMapa = eventos.find((e) => e.ubicacion.coordenadas && e.titulo.includes('Vóley')) ?? eventos.find((e) => e.ubicacion.coordenadas);

await mkdir(SALIDA, { recursive: true });
const browser = await chromium.launch();
const tamanos = { escritorio: { width: 1280, height: 860 }, movil: { width: 390, height: 844 } };

async function capturar(page, nombre) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SALIDA}/${nombre}.png`, fullPage: true });
}

for (const colorScheme of ['light', 'dark']) {
  for (const [dispositivo, viewport] of Object.entries(tamanos)) {
    if (colorScheme === 'dark' && dispositivo === 'movil') continue;
    const sufijo = `${dispositivo}${colorScheme === 'dark' ? '-oscuro' : ''}`;
    const contexto = await browser.newContext({ viewport, locale: 'es-ES', colorScheme });
    await contexto.addInitScript(
      ([t, u]) => { localStorage.setItem('auth_token', t); localStorage.setItem('auth_usuario', u); },
      [token, JSON.stringify(usuario)]
    );
    const page = await contexto.newPage();

    await page.goto(`${WEB}/eventos?vista=mapa`);
    await page.getByRole('region', { name: /Mapa con/ }).waitFor();
    await capturar(page, `tablon-mapa-${sufijo}`);

    // Popup de un marcador abierto con el teclado
    const marcador = page.getByRole('button', { name: new RegExp(conMapa.titulo) });
    if (await marcador.count()) {
      await marcador.focus();
      await page.keyboard.press('Enter');
      await page.locator('.leaflet-popup').waitFor();
      await capturar(page, `tablon-popup-${sufijo}`);
    }

    await page.goto(`${WEB}/eventos/${conMapa._id}`);
    await page.getByRole('region', { name: /Mapa de la ubicación/ }).waitFor();
    await capturar(page, `detalle-mapa-${sufijo}`);

    await page.goto(`${WEB}/eventos/nuevo`);
    await page.getByLabel('Buscar dirección o lugar').fill('Pabellón Juan Ríos Tejera, La Laguna');
    await page.getByLabel('Buscar dirección o lugar').press('Enter');
    const resultado = page.locator('.selector-ubicacion__resultado').first();
    await resultado.waitFor({ timeout: 15000 }).then(() => resultado.click()).catch(() => {});
    await capturar(page, `publicar-mapa-${sufijo}`);

    await contexto.close();
  }
}
await browser.close();
console.log(`Capturas guardadas en ${SALIDA}`);
