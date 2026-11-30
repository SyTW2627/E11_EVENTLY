// Genera las láminas de la guía de estilos: docs/img/iconos.png (set de iconos) y docs/img/marca.png
// (logotipo en claro y oscuro). Lee el registro real de iconos, así que la lámina no se desfasa.
// Requiere Node 23.6 o superior (importa el fichero .ts directamente). Uso: node scripts/catalogo-iconos.mjs
import { chromium } from '@playwright/test';
import { mkdir, readFile } from 'node:fs/promises';

const { ICONOS } = await import('../frontend/src/app/shared/icons/iconos.ts');
const SALIDA = new URL('../docs/img/', import.meta.url);
await mkdir(SALIDA, { recursive: true });

const GRUPOS = [
  ['Deportes', ['futbol', 'futbol-sala', 'padel', 'voley-playa', 'baloncesto', 'tenis', 'running', 'ciclismo', 'natacion', 'deporte']],
  ['Datos de un evento', ['calendario', 'reloj', 'ubicacion', 'personas', 'nivel', 'organizador', 'plaza-libre', 'completo', 'tablon']],
  ['Acciones', ['buscar', 'filtro', 'usuario', 'ajustes', 'editar', 'eliminar', 'cancelar', 'anadir', 'compartir', 'entrar', 'salir', 'menu', 'cerrar', 'flecha-izquierda', 'flecha-derecha', 'chevron-abajo', 'chevron-arriba']],
  ['Apariencia', ['sol', 'luna', 'pantalla']],
  ['Estados y avisos', ['check', 'exito', 'error', 'aviso', 'info']],
];
const ACENTO = {
  futbol: ['#0b5d3b', '#e7efe9'], 'futbol-sala': ['#1d4e89', '#e3eefb'], padel: ['#5b3a96', '#efeaf8'],
  'voley-playa': ['#0c5f6e', '#def0f2'], baloncesto: ['#8a3c04', '#fdf0dc'],
};

const registrados = new Set(GRUPOS.flatMap(([, n]) => n));
const sinGrupo = Object.keys(ICONOS).filter((n) => !registrados.has(n));
if (sinGrupo.length) throw new Error(`Iconos sin grupo en la lámina: ${sinGrupo.join(', ')}`);

const svg = (nombre, t, grosor) =>
  `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="none" stroke="currentColor" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round">${ICONOS[nombre].map((d) => `<path d="${d}"/>`).join('')}</svg>`;

const celda = (n) => {
  const [color, fondo] = ACENTO[n] ?? ['#14201a', '#f4f6f2'];
  return `<div class="celda"><div class="muestra" style="color:${color};background:${fondo}">${svg(n, 40, 1.75)}</div>
    <div class="pequenos">${svg(n, 20, 2)}${svg(n, 16, 2)}</div><code>${n}</code></div>`;
};

const html = `<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;800&display=block">
<style>
  body { margin: 0; padding: 32px; width: 1136px; font-family: Manrope, system-ui, sans-serif; color: #14201a; background: #fff; }
  h2 { margin: 28px 0 12px; font-size: 15px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; color: #0b5d3b; }
  h2:first-child { margin-top: 0; }
  .rejilla { display: grid; grid-template-columns: repeat(7, 1fr); gap: 12px; }
  .celda { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 14px 8px; border: 1px solid #dde3db; border-radius: 12px; }
  .muestra { display: grid; place-items: center; width: 64px; height: 64px; border-radius: 12px; }
  .pequenos { display: flex; gap: 10px; align-items: center; color: #3f4b44; }
  code { font: 600 12px ui-monospace, Menlo, monospace; color: #3f4b44; }
</style></head><body>
${GRUPOS.map(([titulo, nombres]) => `<h2>${titulo}</h2><div class="rejilla">${nombres.map(celda).join('')}</div>`).join('')}
</body></html>`;

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
await pagina.setContent(html);
await pagina.evaluate(() => document.fonts.ready);
await pagina.locator('body').screenshot({ path: new URL('iconos.png', SALIDA).pathname });

// Lámina de marca: logotipo completo, símbolo y versión a una tinta en claro y oscuro
const datos = async (f) => `data:image/svg+xml;base64,${(await readFile(new URL(`../frontend/public/${f}`, import.meta.url))).toString('base64')}`;
const [logo, simbolo, mono] = await Promise.all(['brand/logo.svg', 'brand/logo-mark.svg', 'brand/logo-mono.svg'].map(datos));
const fila = (fondo) => `<div style="display:flex;align-items:center;gap:40px;padding:36px 40px;background:${fondo}">
  <img src="${logo}" height="64"><img src="${logo}" height="28"><img src="${simbolo}" height="64"><img src="${simbolo}" height="24"><img src="${simbolo}" height="16">
  ${fondo === '#ffffff' ? `<img src="${mono}" height="40">` : ''}</div>`;
for (const [esquema, fondo] of [['light', '#ffffff'], ['dark', '#1b1f1d']]) {
  const p = await navegador.newPage({ viewport: { width: 1000, height: 140 }, deviceScaleFactor: 2, colorScheme: esquema });
  await p.setContent(`<body style="margin:0">${fila(fondo)}</body>`);
  await p.screenshot({ path: new URL(`marca-${esquema === 'light' ? 'claro' : 'oscuro'}.png`, SALIDA).pathname });
  await p.close();
}
await navegador.close();
console.log('[catálogo] Generadas docs/img/iconos.png, docs/img/marca-claro.png y docs/img/marca-oscuro.png');
