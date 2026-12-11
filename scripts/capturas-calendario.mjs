// Capturas de «Mi calendario» (perfil) en escritorio y móvil, claro y oscuro.
// Requisitos: MongoDB, backend y frontend en marcha y datos de demo (cd backend && npm run seed).
// Uso: node scripts/capturas-calendario.mjs [carpeta-de-salida]   (por defecto docs/capturas/calendario)
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const WEB = process.env.WEB_URL ?? 'http://localhost:4200';
const API = process.env.API_URL ?? 'http://localhost:3000/api';
const SALIDA = process.argv[2] ?? 'docs/capturas/calendario';
const PASSWORD = process.env.SEED_PASSWORD ?? 'evently-demo';

const login = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'lucia@demo.evently.test', password: PASSWORD }),
});
if (!login.ok) throw new Error('No se pudo iniciar sesión con el usuario de demo. ¿Has ejecutado npm run seed?');
const { token, usuario } = await login.json();

await mkdir(SALIDA, { recursive: true });
const browser = await chromium.launch();
const tamanos = { escritorio: { width: 1280, height: 900 }, movil: { width: 390, height: 844 } };

for (const colorScheme of ['light', 'dark']) {
  for (const [dispositivo, viewport] of Object.entries(tamanos)) {
    const sufijo = `${dispositivo}${colorScheme === 'dark' ? '-oscuro' : ''}`;
    const contexto = await browser.newContext({ viewport, locale: 'es-ES', timezoneId: 'Atlantic/Canary', colorScheme });
    await contexto.addInitScript(
      ([t, u]) => { localStorage.setItem('auth_token', t); localStorage.setItem('auth_usuario', u); },
      [token, JSON.stringify(usuario)]
    );
    const page = await contexto.newPage();
    await page.goto(`${WEB}/perfil`);
    const seccion = page.locator('app-mi-calendario');
    await seccion.locator('.calendario[aria-busy="false"]').waitFor();
    await page.waitForTimeout(400);

    // Día con eventos seleccionado (el primero que tenga alguno a partir de hoy)
    const conEventos = seccion.locator('.calendario__celda:not(.calendario__celda--fuera):has(.calendario__evento)');
    if (await conEventos.count()) await conEventos.first().click();
    // Se aparta el ratón para que el :hover no tiña ninguna celda al desplazar la página
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    await seccion.screenshot({ path: `${SALIDA}/calendario-${sufijo}.png` });

    // Foco de teclado visible sobre un día
    if (dispositivo === 'escritorio' && colorScheme === 'light') {
      await seccion.locator('[role="gridcell"][tabindex="0"]').focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(200);
      await seccion.locator('[role="grid"]').screenshot({ path: `${SALIDA}/calendario-foco-teclado.png` });
    }
    await contexto.close();
  }
}
await browser.close();
console.log(`Capturas guardadas en ${SALIDA}`);
