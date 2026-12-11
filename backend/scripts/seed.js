// Datos de demostración: `npm run seed` (desde backend/).
// Crea unos usuarios y eventos realistas para enseñar la aplicación. Es idempotente: antes de
// insertar borra SOLO los datos de demo de una ejecución anterior. Los usuarios de demo usan el
// dominio @demo.evently.test, distinto del de los tests E2E (e2e-...@example.test), y los
// eventos de demo son los que organizan esos usuarios.
//
// Contraseña de todos los usuarios de demo: SEED_PASSWORD del .env o, si no existe, "evently-demo".
const config = require('../src/config/env');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Usuario = require('../src/models/Usuario');
const Evento = require('../src/models/Evento');
const { puntoDesde } = require('../src/utils/coordenadas');

const DOMINIO_DEMO = '@demo.evently.test';
const FILTRO_USUARIOS_DEMO = { email: /@demo\.evently\.test$/ };
const PASSWORD = process.env.SEED_PASSWORD || 'evently-demo';

const USUARIOS = [
  { nombre: 'Lucía Ortega', alias: 'lucia', nivel: 'intermedio', disciplinas: ['padel', 'voley-playa'], zona: 'La Laguna' },
  { nombre: 'Iván Suárez', alias: 'ivan', nivel: 'avanzado', disciplinas: ['futbol', 'futbol-sala'], zona: 'Santa Cruz' },
  { nombre: 'Marta Díaz', alias: 'marta', nivel: 'principiante', disciplinas: ['baloncesto'], zona: 'La Laguna' },
  { nombre: 'Carlos Rivero', alias: 'carlos', nivel: 'intermedio', disciplinas: ['futbol', 'padel'], zona: 'Puerto de la Cruz' },
];

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

// [organizador, título, disciplina, nivel, instalación, zona, días desde hoy, hora, duración h, aforoMin, aforoMax,
//  inscritos extra, [latitud, longitud] o null]
// Las coordenadas son las de las instalaciones reales en OpenStreetMap. El último evento no tiene
// coordenadas a propósito: representa a los eventos publicados antes del mapa.
const EVENTOS = [
  ['ivan', 'Pachanga de fútbol 7 en La Manzanilla', 'futbol', 'intermedio', 'Campo de La Manzanilla', 'La Laguna', 2, 19, 1.5, 10, 14, ['carlos', 'marta'], [28.4965, -16.3194]],
  ['lucia', 'Pádel dobles nivel medio', 'padel', 'intermedio', 'Club de Pádel Las Mantecas', 'La Laguna', 3, 18, 1.5, 4, 4, ['carlos', 'ivan', 'marta'], [28.4639, -16.2947]],
  ['lucia', 'Vóley playa al atardecer', 'voley-playa', 'todos', 'Playa de Las Teresitas', 'San Andrés', 5, 17, 2, 4, 8, ['marta'], [28.5079, -16.1874]],
  ['marta', 'Baloncesto 3x3 para principiantes', 'baloncesto', 'principiante', 'Pabellón Juan Ríos Tejera', 'La Laguna', 4, 11, 1.5, 6, 9, [], [28.4927, -16.3306]],
  ['carlos', 'Fútbol sala de los jueves', 'futbol-sala', 'avanzado', 'Pabellón Pancho Camurria', 'Santa Cruz', 6, 20, 1, 8, 10, ['ivan'], [28.4569, -16.2684]],
  ['ivan', 'Torneo relámpago de fútbol sala', 'futbol-sala', 'todos', 'Centro Deportivo Puerto de la Cruz', 'Puerto de la Cruz', 9, 10, 4, 10, 20, ['carlos', 'lucia'], [28.4094, -16.5400]],
  ['carlos', 'Pádel madrugador', 'padel', 'principiante', 'Pabellón Municipal Loren (Agua García)', 'Tacoronte', 1, 8, 1, 4, 4, ['marta'], [28.4668, -16.4039]],
  ['marta', 'Baloncesto en el campus', 'baloncesto', 'todos', 'Pabellón del Campus de Guajara', 'La Laguna', 12, 18, 2, 6, 12, ['lucia', 'ivan', 'carlos'], [28.4672, -16.3034]],
  ['lucia', 'Baloncesto en el Santiago Martín', 'baloncesto', 'intermedio', 'Pabellón Insular Santiago Martín', 'La Laguna', 7, 19, 1.5, 6, 10, ['ivan'], null],
];

function fechaA(dias, hora) {
  const fecha = new Date(Date.now() + dias * DIA);
  fecha.setHours(hora, 0, 0, 0);
  return fecha;
}

async function limpiarDemo() {
  const usuarios = await Usuario.find(FILTRO_USUARIOS_DEMO).select('_id');
  const ids = usuarios.map((u) => u._id);
  const eventos = await Evento.deleteMany({ organizador: { $in: ids } });
  // Si algún usuario de demo se inscribió en eventos reales, se le quita de ellos
  await Evento.updateMany({ 'inscritos.usuario': { $in: ids } }, { $pull: { inscritos: { usuario: { $in: ids } } } });
  const borrados = await Usuario.deleteMany(FILTRO_USUARIOS_DEMO);
  return { usuarios: borrados.deletedCount, eventos: eventos.deletedCount };
}

async function sembrar() {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const porAlias = {};
  for (const u of USUARIOS) {
    porAlias[u.alias] = await Usuario.create({
      nombre: u.nombre,
      email: `${u.alias}${DOMINIO_DEMO}`,
      passwordHash,
      nivel: u.nivel,
      preferencias: { disciplinas: u.disciplinas, zona: u.zona },
    });
  }

  for (const [org, titulo, disciplina, nivel, instalacion, zona, dias, hora, horas, aforoMin, aforoMax, extra, latLng] of EVENTOS) {
    const fechaInicio = fechaA(dias, hora);
    const organizador = porAlias[org]._id;
    await Evento.create({
      titulo,
      descripcion: `Evento de demostración de Evently. Trae ropa deportiva y agua; el coste de la pista se reparte entre los asistentes.`,
      disciplina,
      nivel,
      ubicacion: { instalacion, zona, ...(latLng ? { coordenadas: puntoDesde(...latLng) } : {}) },
      fechaInicio,
      fechaFin: new Date(fechaInicio.getTime() + horas * HORA),
      aforoMin,
      aforoMax,
      organizador,
      inscritos: [{ usuario: organizador }, ...extra.map((alias) => ({ usuario: porAlias[alias]._id }))],
    });
  }
}

async function main() {
  const soloLimpiar = process.argv.includes('--limpiar');
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const borrados = await limpiarDemo();
    console.log(`[seed] Datos de demo anteriores borrados: ${borrados.usuarios} usuarios y ${borrados.eventos} eventos`);
    if (soloLimpiar) return;

    await sembrar();
    console.log(`[seed] Creados ${USUARIOS.length} usuarios y ${EVENTOS.length} eventos de demo`);
    console.log('[seed] Usuarios (misma contraseña para todos):');
    for (const u of USUARIOS) console.log(`        ${u.alias}${DOMINIO_DEMO}  (${u.nombre})`);
    console.log(process.env.SEED_PASSWORD ? '[seed] Contraseña: la de SEED_PASSWORD' : `[seed] Contraseña: ${PASSWORD}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(`[seed] Error: ${err.message}`);
  process.exit(1);
});
