// Flujos completos de usuario desde la interfaz (registro, eventos, inscripciones y perfil).
// Todos los datos van marcados ([E2E] y e2e-...@example.test) y los borra el globalTeardown.
import { test, expect } from './utils/fixtures';
import {
  abrirSesion,
  contrasenaAleatoria,
  crearEventoPorApi,
  crearUsuarioAutenticado,
  emailE2E,
  idEjecucion,
  tituloE2E,
} from './utils/datos';

// Fecha de mañana en formato YYYY-MM-DD (hora local del navegador)
function manana(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

test.describe('Sesión', () => {
  test('registro → sesión persistente tras recargar → logout → login', async ({ page }) => {
    const email = emailE2E();
    const password = contrasenaAleatoria();

    await page.goto('/registro');
    await page.getByLabel('Nombre').fill('Ana E2E');
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña', { exact: true }).fill(password);
    await page.getByLabel('Repetir contraseña').fill(password);
    await page.getByRole('button', { name: 'Registrarme gratis' }).click();
    await expect(page).toHaveURL(/\/onboarding$/);

    // La sesión sobrevive a una recarga y la cabecera muestra las iniciales del usuario
    await page.reload();
    await expect(page.getByRole('link', { name: /Mi perfil \(Ana E2E\)/ })).toHaveText('AE');

    await page.getByRole('button', { name: 'Salir' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible();

    // Ya sin sesión, el perfil exige identificarse y después se vuelve a él
    await page.goto('/perfil');
    await expect(page).toHaveURL(/\/login\?redirect=%2Fperfil$/);
    await page.getByLabel('Correo electrónico').fill(email);
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar a mi cuenta' }).click();
    await expect(page).toHaveURL(/\/perfil$/);
    await expect(page.getByLabel('Nombre')).toHaveValue('Ana E2E');
  });

  test('con sesión iniciada, login y registro redirigen al tablón', async ({ page, request }) => {
    const usuario = await crearUsuarioAutenticado(request);
    await abrirSesion(page, usuario);
    await page.goto('/registro');
    await expect(page).toHaveURL(/\/eventos$/);
  });

  test('si el backend rechaza el token, se cierra la sesión y se vuelve al login', async ({ page, request }) => {
    const usuario = await crearUsuarioAutenticado(request);
    // Token con formato JWT, sin caducidad legible y con una firma que el backend no acepta
    await abrirSesion(page, { ...usuario, token: `${usuario.token.split('.').slice(0, 2).join('.')}.firma-falsa` });
    await page.goto('/perfil');
    await expect(page).toHaveURL(/\/login\?redirect=%2Fperfil$/);
    await expect(page.getByText('Token inválido. Vuelve a iniciar sesión.')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('auth_token'))).toBeNull();
  });

  test('una ruta inexistente muestra la página 404', async ({ page }) => {
    await page.goto('/esto-no-existe');
    await expect(page.getByRole('heading', { name: 'Esta página no existe' })).toBeVisible();
    await page.getByRole('link', { name: 'Volver a los eventos' }).click();
    await expect(page).toHaveURL(/\/eventos$/);
  });
});

test.describe('Eventos', () => {
  test('publicar desde el formulario → ficha → aparece en el tablón y en mi perfil', async ({ page, request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const titulo = tituloE2E('Pachanga formulario');
    await abrirSesion(page, organizador);

    await page.goto('/eventos/nuevo');
    // Enviar vacío muestra los errores en línea y no publica
    await page.getByRole('button', { name: 'Publicar en el tablón' }).click();
    await expect(page.getByText('El título es obligatorio.')).toBeVisible();
    await expect(page.getByLabel('Título del evento')).toBeFocused();

    await page.getByLabel('Título del evento').fill(titulo);
    await page.getByLabel('Deporte').selectOption('padel');
    await page.getByLabel('Nivel').selectOption('intermedio');
    await page.getByLabel('Instalación').fill('Pabellón E2E');
    await page.getByLabel('Zona').fill(`Formulario E2E ${idEjecucion()}`);
    await page.getByLabel('Fecha').fill(manana());
    await page.getByLabel('Hora de inicio').fill('18:00');
    await page.getByLabel('Hora de fin').fill('19:30');
    await page.getByLabel('Aforo mínimo').fill('2');
    await page.getByLabel('Aforo máximo').fill('4');
    await page.getByRole('button', { name: 'Publicar en el tablón' }).click();

    // Ficha del evento: el organizador ocupa una plaza
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    await expect(page.getByText('Quedan 3 plazas libres')).toBeVisible();
    await expect(page.getByText('Organizas este evento')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Apuntarme' })).toHaveCount(0);

    // Tablón: búsqueda por texto
    await page.goto('/eventos');
    await page.getByLabel('Buscar').fill(titulo);
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.getByRole('heading', { name: titulo })).toBeVisible();
    await expect(page.getByText('1 evento encontrado')).toBeVisible();

    // Perfil: aparece en «Organizo»
    await page.goto('/perfil');
    await expect(page.getByRole('link', { name: new RegExp(titulo.replace(/[[\]]/g, '\\$&')) })).toBeVisible();
  });

  test('inscribirse y darse de baja desde la ficha actualiza las plazas al momento', async ({ page, request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const jugador = await crearUsuarioAutenticado(request, 'Jugador E2E');
    const evento = await crearEventoPorApi(request, organizador, { aforoMin: 2, aforoMax: 3 });
    await abrirSesion(page, jugador);

    await page.goto(`/eventos/${evento._id}`);
    await expect(page.getByText('Quedan 2 plazas libres')).toBeVisible();
    await page.getByRole('button', { name: 'Apuntarme' }).click();
    await expect(page.getByText('Inscripción realizada correctamente')).toBeVisible();
    await expect(page.getByText('Queda 1 plaza libre')).toBeVisible();
    await expect(page.getByText('Estás inscrito')).toBeVisible();

    // En el perfil aparece en «Me he apuntado»
    await page.goto('/perfil');
    await page.getByRole('tab', { name: /Me he apuntado/ }).click();
    await expect(page.getByRole('link', { name: new RegExp(evento.titulo.replace(/[[\]]/g, '\\$&')) })).toBeVisible();

    // Baja con confirmación: libera la plaza
    await page.goto(`/eventos/${evento._id}`);
    await page.getByRole('button', { name: 'Darme de baja' }).click();
    const dialogo = page.getByRole('dialog', { name: '¿Darte de baja?' });
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Sí, darme de baja' }).click();
    await expect(page.getByText('Baja realizada correctamente')).toBeVisible();
    await expect(page.getByText('Quedan 2 plazas libres')).toBeVisible();
  });

  test('aforo 3: el organizador y dos jugadores lo llenan y el tercero ve el evento completo', async ({ page, request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const evento = await crearEventoPorApi(request, organizador, { aforoMin: 2, aforoMax: 3 });
    for (const nombre of ['Jugador 1 E2E', 'Jugador 2 E2E']) {
      const jugador = await crearUsuarioAutenticado(request, nombre);
      await abrirSesion(page, jugador);
      await page.goto(`/eventos/${evento._id}`);
      await page.getByRole('button', { name: 'Apuntarme' }).click();
      await expect(page.getByText('Estás inscrito')).toBeVisible();
    }

    const tercero = await crearUsuarioAutenticado(request, 'Jugador 3 E2E');
    await abrirSesion(page, tercero);
    await page.goto(`/eventos/${evento._id}`);
    await expect(page.getByText('No quedan plazas libres')).toBeVisible();
    await expect(page.locator('.ficha').getByText('Completo', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Apuntarme' })).toHaveCount(0);
  });

  test('un invitado que quiere apuntarse pasa por el login y vuelve al evento', async ({ page, request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const jugador = await crearUsuarioAutenticado(request, 'Jugador E2E');
    const evento = await crearEventoPorApi(request, organizador);

    await page.goto(`/eventos/${evento._id}`);
    await page.getByRole('link', { name: 'Inicia sesión para apuntarte' }).click();
    await expect(page).toHaveURL(new RegExp(`/login\\?redirect=%2Feventos%2F${evento._id}$`));
    await page.getByLabel('Correo electrónico').fill(jugador.email);
    await page.getByLabel('Contraseña').fill(jugador.password);
    await page.getByRole('button', { name: 'Entrar a mi cuenta' }).click();
    await expect(page).toHaveURL(new RegExp(`/eventos/${evento._id}$`));
    await expect(page.getByRole('button', { name: 'Apuntarme' })).toBeVisible();
  });

  test('el organizador edita y cancela su evento; nadie más puede editarlo', async ({ page, request }) => {
    const organizador = await crearUsuarioAutenticado(request, 'Organizador E2E');
    const otro = await crearUsuarioAutenticado(request, 'Intruso E2E');
    const evento = await crearEventoPorApi(request, organizador);
    const nuevoTitulo = `${evento.titulo} editado`;

    // Otro usuario: sin botones de gestión y la URL de edición muestra un aviso
    await abrirSesion(page, otro);
    await page.goto(`/eventos/${evento._id}`);
    await expect(page.getByRole('link', { name: 'Editar evento' })).toHaveCount(0);
    await page.goto(`/eventos/${evento._id}/editar`);
    await expect(page.getByText('Solo el organizador puede editar este evento.')).toBeVisible();

    // Organizador: edita el título
    await abrirSesion(page, organizador);
    await page.goto(`/eventos/${evento._id}`);
    await page.getByRole('link', { name: 'Editar evento' }).click();
    await expect(page.getByLabel('Título del evento')).toHaveValue(evento.titulo);
    await page.getByLabel('Título del evento').fill(nuevoTitulo);
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('heading', { level: 1, name: nuevoTitulo })).toBeVisible();

    // Cancelación con confirmación
    await page.getByRole('button', { name: 'Cancelar evento' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Sí, cancelar evento' }).click();
    await expect(page.getByText('El organizador ha cancelado este evento.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Editar evento' })).toHaveCount(0);

    // Un evento cancelado desaparece del tablón
    await page.goto('/eventos');
    await page.getByLabel('Buscar').fill(nuevoTitulo);
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.getByText('Ningún evento coincide con tu búsqueda')).toBeVisible();
  });
});

test.describe('Perfil', () => {
  test('editar mis datos se guarda en la API y se refleja en la cabecera', async ({ page, request }) => {
    const usuario = await crearUsuarioAutenticado(request, 'Perfil E2E');
    await abrirSesion(page, usuario);

    await page.goto('/perfil');
    await expect(page.getByLabel('Nombre')).toHaveValue('Perfil E2E');
    await page.getByLabel('Nombre').fill('Rosa Martín');
    await page.getByLabel('Tu nivel de juego').selectOption('avanzado');
    await page.getByText('Baloncesto', { exact: true }).click();
    await page.getByLabel('Zona habitual').fill('Santa Cruz');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('Tus datos se han guardado.')).toBeVisible();
    await expect(page.getByRole('link', { name: /Mi perfil/ })).toHaveText('RM');

    // Tras recargar, los datos vienen de la API
    await page.reload();
    await expect(page.getByLabel('Nombre')).toHaveValue('Rosa Martín');
    await expect(page.getByLabel('Tu nivel de juego')).toHaveValue('avanzado');
    await expect(page.getByLabel('Zona habitual')).toHaveValue('Santa Cruz');
  });
});
