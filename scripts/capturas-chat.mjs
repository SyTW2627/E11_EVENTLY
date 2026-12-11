// Capturas del chat de la ficha (organizador, inscrito y bloqueado) en escritorio y móvil, claro y oscuro.
// Requisitos: MongoDB, backend y frontend en marcha y datos de demo (cd backend && npm run seed),
// que incluyen conversaciones en «Pádel dobles nivel medio» y «Pachanga de fútbol 7 en La Manzanilla».
// Uso: node scripts/capturas-chat.mjs [carpeta-de-salida]   (por defecto docs/capturas/chat)
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const WEB = process.env.WEB_URL ?? 'http://localhost:4200';
const API = process.env.API_URL ?? 'http://localhost:3000/api';
const SALIDA = process.argv[2] ?? 'docs/capturas/chat';
const PASSWORD = process.env.SEED_PASSWORD ?? 'evently-demo';

async function sesion(alias) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${alias}@demo.evently.test`, password: PASSWORD }),
  });
  if (!res.ok) throw new Error('No se pudo iniciar sesión con el usuario de demo. ¿Has ejecutado npm run seed?');
  return res.json();
}

const { eventos } = await (await fetch(`${API}/events?limit=50`)).json();
const padel = eventos.find((e) => e.titulo === 'Pádel dobles nivel medio');
const futbol = eventos.find((e) => e.titulo === 'Pachanga de fútbol 7 en La Manzanilla');
if (!padel || !futbol) throw new Error('Faltan los eventos de demo. Ejecuta npm run seed.');

// [nombre, usuario, evento]: Lucía organiza el pádel; Carlos está inscrito; Lucía no está en el fútbol
const vistas = [
  ['organizador', 'lucia', padel],
  ['inscrito', 'carlos', padel],
  ['bloqueado', 'lucia', futbol],
];

await mkdir(SALIDA, { recursive: true });
const browser = await chromium.launch();
const tamanos = { escritorio: { width: 1280, height: 900 }, movil: { width: 390, height: 844 } };

for (const colorScheme of ['light', 'dark']) {
  for (const [dispositivo, viewport] of Object.entries(tamanos)) {
    const sufijo = `${dispositivo}${colorScheme === 'dark' ? '-oscuro' : ''}`;
    for (const [nombre, alias, evento] of vistas) {
      if (nombre === 'bloqueado' && colorScheme === 'dark' && dispositivo === 'movil') continue;
      const { token, usuario } = await sesion(alias);
      const contexto = await browser.newContext({ viewport, locale: 'es-ES', timezoneId: 'Atlantic/Canary', colorScheme });
      await contexto.addInitScript(
        ([t, u]) => { localStorage.setItem('auth_token', t); localStorage.setItem('auth_usuario', u); },
        [token, JSON.stringify(usuario)]
      );
      const page = await contexto.newPage();
      await page.goto(`${WEB}/eventos/${evento._id}`);
      const chat = page.locator('app-chat-evento');
      await chat.waitFor();
      if (nombre !== 'bloqueado') {
        await chat.locator('.burbuja').first().waitFor();
        // Borrador a medio escribir para enseñar el contador
        if (nombre === 'inscrito') await chat.getByLabel('Escribe un mensaje').fill('Yo puedo llevar agua para todos.');
      }
      await page.mouse.move(0, 0);
      await page.waitForTimeout(500);
      await chat.screenshot({ path: `${SALIDA}/chat-${nombre}-${sufijo}.png` });
      await contexto.close();
    }
  }
}
await browser.close();
console.log(`Capturas guardadas en ${SALIDA}`);
