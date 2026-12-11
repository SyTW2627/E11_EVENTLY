// Mapa de eventos: geolocalización al publicar, ficha con «Cómo llegar» y vista de mapa del tablón.
// Ni las teselas de OpenStreetMap ni la búsqueda de direcciones salen a internet: se interceptan con
// page.route (las teselas desde el navegador y /api/geocode, que es quien consulta Nominatim).
import type { Page } from '@playwright/test';
import { test, expect } from './utils/fixtures';
import { API, abrirSesion, cabeceraAuth, crearEventoPorApi, crearUsuarioAutenticado, idEjecucion, tituloE2E } from './utils/datos';
import { comprobarAccesibilidad } from './utils/accesibilidad';

// PNG transparente de 1×1 que sustituye a cada tesela del mapa
const TESELA = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const PABELLON = { nombre: 'Pabellón Juan Ríos Tejera, Calle Leopoldo de la Rosa Olivera, San Cristóbal de La Laguna', lat: 28.4926902, lng: -16.3306102 };

async function interceptarMapa(page: Page): Promise<string[]> {
  const peticionesExternas: string[] = [];
  // Cualquier otra petición a OSM o Nominatim desde el navegador sería un error: se registra y se corta.
  // Playwright prueba las rutas en orden inverso al de registro, así que las teselas van después.
  await page.route(/nominatim|openstreetmap\.org/, (route) => {
    peticionesExternas.push(route.request().url());
    return route.abort();
  });
  await page.route('https://tile.openstreetmap.org/**', (route) => route.fulfill({ contentType: 'image/png', body: TESELA }));
  return peticionesExternas;
}

function manana(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function rellenarFormulario(page: Page, titulo: string, zona: string) {
  await page.getByLabel('Título del evento').fill(titulo);
  await page.getByLabel('Deporte').selectOption('baloncesto');
  await page.getByLabel('Instalación').fill('Pabellón Juan Ríos Tejera');
  await page.getByLabel('Zona', { exact: true }).fill(zona);
  await page.getByLabel('Fecha').fill(manana());
  await page.getByLabel('Hora de inicio').fill('18:00');
  await page.getByLabel('Hora de fin').fill('19:30');
}

const punto = (lat: number, lng: number) => ({ type: 'Point' as const, coordinates: [lng, lat] as [number, number] });

test.describe('Mapa de eventos', () => {
  test('publicar buscando la dirección → ficha con mapa, marcador y «Cómo llegar»', async ({ page, request }) => {
    const externas = await interceptarMapa(page);
    let consultas = 0;
    await page.route('**/api/geocode?**', (route) => {
      consultas += 1;
      return route.fulfill({ json: { resultados: [PABELLON], cache: false } });
    });
    const organizador = await crearUsuarioAutenticado(request, 'Organizador Mapa');
    const titulo = tituloE2E('Baloncesto con mapa');
    await abrirSesion(page, organizador);

    await page.goto('/eventos/nuevo');
    await rellenarFormulario(page, titulo, `Mapa E2E ${idEjecucion()}`);
    // Escribir varias letras seguidas solo lanza una búsqueda (debounce)
    await page.getByLabel('Buscar dirección o lugar').pressSequentially('Juan Ríos', { delay: 30 });
    await expect(page.getByText('1 resultado. Elige uno para colocar el pin.')).toBeVisible();
    expect(consultas).toBe(1);
    await page.getByRole('button', { name: /Pabellón Juan Ríos Tejera, Calle Leopoldo/ }).click();
    await expect(page.getByLabel('Latitud')).toHaveValue('28.49269');
    await expect(page.getByLabel('Longitud')).toHaveValue('-16.33061');
    await expect(page.getByRole('button', { name: 'Ubicación del evento' })).toBeVisible();
    await comprobarAccesibilidad(page);

    await page.getByRole('button', { name: 'Publicar en el tablón' }).click();
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();

    const mapa = page.getByRole('region', { name: /Mapa de la ubicación: Pabellón Juan Ríos Tejera/ });
    await expect(mapa).toBeVisible();
    await expect(mapa.getByRole('button', { name: /Pabellón Juan Ríos Tejera/ })).toBeVisible();
    await expect(page.getByText('© Colaboradores de OpenStreetMap')).toBeVisible();
    const llegar = page.getByRole('link', { name: /Cómo llegar/ });
    await expect(llegar).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=28.49269,-16.33061');
    await expect(llegar).toHaveAttribute('target', '_blank');
    await expect(llegar).toHaveAttribute('rel', /noopener/);
    await comprobarAccesibilidad(page);

    // La API guarda el punto GeoJSON
    const id = page.url().split('/').pop();
    const { evento } = await (await request.get(`${API}/events/${id}`)).json();
    expect(evento.ubicacion.coordenadas).toEqual(punto(28.49269, -16.33061));
    expect(externas).toEqual([]);
  });

  test('si falla la búsqueda, el pin se coloca a mano con un clic en el mapa', async ({ page, request }) => {
    await interceptarMapa(page);
    await page.route('**/api/geocode?**', (route) =>
      route.fulfill({ status: 502, json: { mensaje: 'El buscador de direcciones ha fallado. Coloca el pin en el mapa a mano.' } })
    );
    const organizador = await crearUsuarioAutenticado(request, 'Organizador Mapa');
    const titulo = tituloE2E('Pin a mano');
    await abrirSesion(page, organizador);

    await page.goto('/eventos/nuevo');
    await rellenarFormulario(page, titulo, `Mapa E2E ${idEjecucion()}`);
    await page.getByLabel('Buscar dirección o lugar').fill('Pabellón inventado');
    await page.getByLabel('Buscar dirección o lugar').press('Enter');
    // El interceptor común no muestra los detalles de los 5xx; el selector añade cómo seguir
    await expect(page.locator('#ubicacion-estado')).toContainText('Puedes colocar el pin haciendo clic en el mapa.');
    // Enter en el buscador no envía el formulario
    await expect(page).toHaveURL(/\/eventos\/nuevo$/);

    await page.getByRole('region', { name: /Mapa para situar el evento/ }).click({ position: { x: 200, y: 140 } });
    await expect(page.getByLabel('Latitud')).not.toHaveValue('');
    const lat = Number(await page.getByLabel('Latitud').inputValue());
    const lng = Number(await page.getByLabel('Longitud').inputValue());
    // Centro por defecto: Tenerife
    expect(lat).toBeGreaterThan(27.5);
    expect(lat).toBeLessThan(29);
    expect(lng).toBeGreaterThan(-17.5);
    expect(lng).toBeLessThan(-15.5);

    await page.getByRole('button', { name: 'Publicar en el tablón' }).click();
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    await expect(page.getByRole('link', { name: /Cómo llegar/ })).toHaveAttribute('href', `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`);
  });

  test('un evento sin coordenadas (antiguo) muestra solo la dirección', async ({ page, request }) => {
    await interceptarMapa(page);
    const organizador = await crearUsuarioAutenticado(request);
    const evento = await crearEventoPorApi(request, organizador);
    await page.goto(`/eventos/${evento._id}`);
    await expect(page.getByRole('heading', { level: 1, name: evento.titulo })).toBeVisible();
    await expect(page.getByText('Pabellón E2E')).toBeVisible();
    await expect(page.getByRole('region', { name: /Mapa/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Cómo llegar/ })).toHaveCount(0);
  });

  test('tablón: la vista Mapa respeta los filtros, abre el popup del marcador y lleva a la ficha', async ({ page, request }) => {
    await interceptarMapa(page);
    const organizador = await crearUsuarioAutenticado(request);
    const zona = `Mapa tablón ${idEjecucion()}`;
    const conMapa = await crearEventoPorApi(request, organizador, {
      titulo: tituloE2E('Vóley en Las Teresitas'),
      disciplina: 'voley-playa',
      ubicacion: { instalacion: 'Playa de Las Teresitas', zona, coordenadas: punto(28.5079, -16.1874) },
    });
    const otro = await crearEventoPorApi(request, organizador, {
      titulo: tituloE2E('Pádel en Las Mantecas'),
      disciplina: 'padel',
      ubicacion: { instalacion: 'Club de Pádel Las Mantecas', zona, coordenadas: punto(28.4639, -16.2947) },
    });
    const sinMapa = await crearEventoPorApi(request, organizador, {
      titulo: tituloE2E('Fútbol sin ubicación'),
      ubicacion: { instalacion: 'Campo antiguo', zona },
    });
    // Un evento de otra zona no debe aparecer con el filtro activo
    await crearEventoPorApi(request, organizador, {
      titulo: tituloE2E('Fuera del filtro'),
      ubicacion: { instalacion: 'Otra', zona: `Otra zona ${idEjecucion()}`, coordenadas: punto(28.41, -16.54) },
    });

    await page.goto(`/eventos?zona=${encodeURIComponent(zona)}`);
    await expect(page.getByText('3 eventos encontrados')).toBeVisible();
    await page.getByRole('button', { name: 'Mapa', exact: true }).click();
    await expect(page).toHaveURL(/vista=mapa/);
    await expect(page.getByRole('button', { name: 'Mapa', exact: true })).toHaveAttribute('aria-pressed', 'true');

    const mapa = page.getByRole('region', { name: 'Mapa con 2 eventos' });
    await expect(mapa).toBeVisible();
    await expect(page.getByText('2 de 3 eventos aparecen en el mapa.')).toBeVisible();
    await expect(page.getByRole('link', { name: sinMapa.titulo })).toBeVisible();

    // Marcador accesible con teclado: Enter abre el popup
    const marcador = mapa.getByRole('button', { name: new RegExp(conMapa.titulo.replace(/[[\]]/g, '\\$&')) });
    await expect(marcador).toBeVisible();
    await expect(mapa.getByRole('button', { name: new RegExp(otro.titulo.replace(/[[\]]/g, '\\$&')) })).toBeVisible();
    await marcador.focus();
    await page.keyboard.press('Enter');
    const popup = page.locator('.leaflet-popup');
    await expect(popup.getByText(conMapa.titulo)).toBeVisible();
    await expect(popup.getByText(/plazas libres/)).toBeVisible();
    await comprobarAccesibilidad(page);

    await popup.getByRole('link', { name: 'Ver ficha del evento' }).click();
    await expect(page).toHaveURL(new RegExp(`/eventos/${conMapa._id}$`));
    await expect(page.getByRole('heading', { level: 1, name: conMapa.titulo })).toBeVisible();

    // Al volver, la vista de mapa se conserva en la URL
    await page.goBack();
    await expect(page.getByRole('region', { name: 'Mapa con 2 eventos' })).toBeVisible();
  });

  test('la API rechaza coordenadas fuera de rango', async ({ request }) => {
    const organizador = await crearUsuarioAutenticado(request);
    const respuesta = await request.post(`${API}/events`, {
      headers: cabeceraAuth(organizador.token),
      data: {
        titulo: tituloE2E('Coordenadas inválidas'),
        disciplina: 'futbol',
        ubicacion: { instalacion: 'X', zona: 'Y', coordenadas: punto(120, -16.3) },
        fechaInicio: new Date(Date.now() + 86_400_000).toISOString(),
        fechaFin: new Date(Date.now() + 90_000_000).toISOString(),
        aforoMin: 2,
        aforoMax: 4,
      },
    });
    expect(respuesta.status()).toBe(400);
    expect((await respuesta.json()).detalles).toHaveProperty(['ubicacion.coordenadas.coordinates']);
  });
});
