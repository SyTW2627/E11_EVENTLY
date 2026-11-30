// Capturas de las pantallas principales (escritorio y móvil) con Playwright.
// Requisitos: MongoDB, backend y frontend en marcha y datos de demo (cd backend && npm run seed).
// Uso: node scripts/capturas.mjs [carpeta-de-salida]   (por defecto docs/capturas/despues)
// Modo oscuro: ESQUEMA=dark node scripts/capturas.mjs docs/capturas/oscuro
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const WEB = process.env.WEB_URL ?? 'http://localhost:4200';
const API = process.env.API_URL ?? 'http://localhost:3000/api';
const SALIDA = process.argv[2] ?? 'docs/capturas/despues';
const colorScheme = process.env.ESQUEMA === 'dark' ? 'dark' : 'light';
const EMAIL = 'lucia@demo.evently.test';
const PASSWORD = process.env.SEED_PASSWORD ?? 'evently-demo';

const login = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
});
if (!login.ok) throw new Error('No se pudo iniciar sesión con el usuario de demo. ¿Has ejecutado npm run seed?');
const { token, usuario } = await login.json();

const { eventos } = await (await fetch(`${API}/events?limit=50`)).json();
const ajeno = eventos.find((e) => e.organizador._id !== usuario._id && !e.completo) ?? eventos[0];
const propio = eventos.find((e) => e.organizador._id === usuario._id) ?? eventos[0];

await mkdir(SALIDA, { recursive: true });
const browser = await chromium.launch();
const tamanos = { escritorio: { width: 1280, height: 800 }, movil: { width: 390, height: 844 } };

async function capturar(page, nombre, dispositivo) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SALIDA}/${nombre}-${dispositivo}.png`, fullPage: true });
}

for (const [dispositivo, viewport] of Object.entries(tamanos)) {
  // Invitado
  const invitado = await browser.newContext({ viewport, locale: 'es-ES', colorScheme });
  let page = await invitado.newPage();
  for (const [nombre, ruta] of [['login', '/login'], ['registro', '/registro'], ['tablon-invitado', '/eventos'], ['404', '/ruta-inexistente']]) {
    await page.goto(WEB + ruta);
    await capturar(page, nombre, dispositivo);
  }
  await invitado.close();

  // Con sesión
  const conSesion = await browser.newContext({ viewport, locale: 'es-ES', colorScheme });
  await conSesion.addInitScript(
    ([t, u]) => { localStorage.setItem('auth_token', t); localStorage.setItem('auth_usuario', u); },
    [token, JSON.stringify(usuario)]
  );
  page = await conSesion.newPage();
  for (const [nombre, ruta] of [
    ['tablon', '/eventos'],
    ['detalle', `/eventos/${ajeno._id}`],
    ['detalle-organizador', `/eventos/${propio._id}`],
    ['publicar', '/eventos/nuevo'],
    ['editar', `/eventos/${propio._id}/editar`],
    ['perfil', '/perfil'],
    ['onboarding', '/onboarding'],
  ]) {
    await page.goto(WEB + ruta);
    await capturar(page, nombre, dispositivo);
  }
  // Validación en línea del formulario de publicar
  await page.goto(WEB + '/eventos/nuevo');
  await page.getByRole('button', { name: 'Publicar en el tablón' }).click();
  await capturar(page, 'publicar-errores', dispositivo);
  await conSesion.close();
}

await browser.close();
console.log(`Capturas guardadas en ${SALIDA}`);
