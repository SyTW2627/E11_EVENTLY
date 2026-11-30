// Genera los favicons, iconos del manifest e imagen Open Graph a partir de los SVG de marca
// (frontend/public/brand/*.svg y frontend/public/favicon.svg). Solo usa Playwright, que ya es
// dependencia de desarrollo del proyecto: no añade dependencias de ejecución.
// Uso: node scripts/generar-marca.mjs
import { chromium } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';

const PUBLICO = new URL('../frontend/public/', import.meta.url);
const ruta = (f) => new URL(f, PUBLICO);
const dataUri = async (f) => `data:image/svg+xml;base64,${(await readFile(ruta(f))).toString('base64')}`;

const MARCA = '#0b5d3b';
const FONDO = '#f4f6f2';

// Símbolo "a sangre" (sin esquinas transparentes) para iOS y los iconos enmascarables de Android,
// que recortan ellos mismos la forma. El glifo ocupa el área segura central.
const simboloASangre = (escala) => `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="100%" height="100%">
    <rect width="48" height="48" fill="${MARCA}"/>
    <g transform="translate(24 24) scale(${escala}) translate(-24 -24)">
      <path d="M15 14v20M15 14h18M15 24h7M15 34h18" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="32" cy="24" r="4" fill="#fff"/>
    </g>
  </svg>`;

const navegador = await chromium.launch();

async function png(html, ancho, alto = ancho, transparente = true) {
  const pagina = await navegador.newPage({ viewport: { width: ancho, height: alto }, colorScheme: 'light' });
  await pagina.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${html}</body></html>`);
  await pagina.waitForLoadState('networkidle');
  const imagen = await pagina.screenshot({ omitBackground: transparente, type: 'png' });
  await pagina.close();
  return imagen;
}

const favicon = await dataUri('favicon.svg');
const img = (src, t) => `<img src="${src}" width="${t}" height="${t}" style="display:block">`;

// Favicons PNG (16, 32, 48) a partir del favicon.svg en modo claro
const tamanosIco = [16, 32, 48];
const pngsIco = [];
for (const t of tamanosIco) pngsIco.push(await png(img(favicon, t), t));
await writeFile(ruta('favicon-16x16.png'), pngsIco[0]);
await writeFile(ruta('favicon-32x32.png'), pngsIco[1]);

// favicon.ico con entradas PNG (formato admitido por todos los navegadores actuales)
function crearIco(imagenes, tamanos) {
  const cabecera = Buffer.alloc(6);
  cabecera.writeUInt16LE(0, 0);
  cabecera.writeUInt16LE(1, 2);
  cabecera.writeUInt16LE(imagenes.length, 4);
  const entradas = [];
  let desplazamiento = 6 + 16 * imagenes.length;
  imagenes.forEach((datos, i) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(tamanos[i] % 256, 0);
    e.writeUInt8(tamanos[i] % 256, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(datos.length, 8);
    e.writeUInt32LE(desplazamiento, 12);
    desplazamiento += datos.length;
    entradas.push(e);
  });
  return Buffer.concat([cabecera, ...entradas, ...imagenes]);
}
await writeFile(ruta('favicon.ico'), crearIco(pngsIco, tamanosIco));

// Apple touch icon (180) e iconos del manifest (192 y 512, válidos también como maskable)
await writeFile(ruta('apple-touch-icon.png'), await png(simboloASangre(0.82), 180, 180, false));
await writeFile(ruta('icon-192.png'), await png(simboloASangre(0.7), 192, 192, false));
await writeFile(ruta('icon-512.png'), await png(simboloASangre(0.7), 512, 512, false));

// Imagen Open Graph 1200×630
const logo = await dataUri('brand/logo.svg');
const og = `
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@600;800&display=block">
  <div style="width:1200px;height:630px;box-sizing:border-box;padding:96px 104px;background:${FONDO};
              font-family:Manrope,system-ui,sans-serif;display:flex;flex-direction:column;justify-content:space-between;
              border-bottom:16px solid ${MARCA}">
    <img src="${logo}" style="height:88px;width:auto;align-self:flex-start">
    <div>
      <p style="margin:0;font-size:64px;line-height:1.08;font-weight:800;letter-spacing:-0.02em;color:#14201a;max-width:900px">
        Encuentra tu próximo partido cerca de ti
      </p>
      <p style="margin:28px 0 0;font-size:30px;font-weight:600;color:#3f4b44">
        Organiza partidos y únete a eventos deportivos amateur
      </p>
    </div>
  </div>`;
const paginaOg = await navegador.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light' });
await paginaOg.setContent(`<!doctype html><html><body style="margin:0">${og}</body></html>`);
await paginaOg.waitForLoadState('networkidle');
await paginaOg.evaluate(() => document.fonts.ready);
await writeFile(ruta('og-image.png'), await paginaOg.screenshot({ type: 'png' }));

await navegador.close();
console.log('[marca] Generados favicon.ico, favicon-16x16.png, favicon-32x32.png, apple-touch-icon.png, icon-192.png, icon-512.png y og-image.png');
