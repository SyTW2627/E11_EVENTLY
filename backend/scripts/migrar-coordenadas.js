// Migración opcional: añade coordenadas a los eventos que no las tienen geocodificando
// "instalación, zona" con Nominatim (1 petición por segundo, igual que GET /api/geocode).
//
// Uso (desde backend/):
//   npm run migrar:coordenadas                 -> eventos activos y no terminados sin coordenadas
//   npm run migrar:coordenadas -- --todos      -> también cancelados y terminados
//   npm run migrar:coordenadas -- --simular    -> muestra qué haría, sin escribir nada
//
// Si un evento no se encuentra, se deja como está: la ficha muestra solo la dirección y el mapa lo ignora.
const config = require('../src/config/env');
const mongoose = require('mongoose');
const Evento = require('../src/models/Evento');
const geocodificacion = require('../src/services/geocodificacion.service');
const { puntoDesde } = require('../src/utils/coordenadas');

async function main() {
  const simular = process.argv.includes('--simular');
  const todos = process.argv.includes('--todos');

  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 5000 });
  try {
    const filtro = { 'ubicacion.coordenadas': { $exists: false } };
    if (!todos) Object.assign(filtro, { estado: 'activo', fechaFin: { $gt: new Date() } });

    const eventos = await Evento.find(filtro).select('titulo ubicacion').limit(500);
    console.log(`[migracion] ${eventos.length} eventos sin coordenadas${simular ? ' (simulación)' : ''}`);

    let actualizados = 0;
    for (const evento of eventos) {
      const consulta = `${evento.ubicacion.instalacion}, ${evento.ubicacion.zona}`;
      try {
        const { resultados } = await geocodificacion.buscar(consulta);
        const [primero] = resultados;
        if (!primero) {
          console.log(`  - Sin resultados: "${consulta}" (${evento.titulo})`);
          continue;
        }
        console.log(`  + ${evento.titulo}: ${primero.lat}, ${primero.lng} (${primero.nombre})`);
        if (!simular) {
          // Solo se escribe el campo nuevo: no se revalidan otros datos antiguos del evento
          await Evento.updateOne({ _id: evento._id }, { $set: { 'ubicacion.coordenadas': puntoDesde(primero.lat, primero.lng) } });
          actualizados += 1;
        }
      } catch (err) {
        console.log(`  ! Error con "${consulta}": ${err.message}`);
      }
    }
    console.log(simular ? '[migracion] Simulación terminada: no se ha escrito nada' : `[migracion] Actualizados ${actualizados} eventos`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error(`[migracion] Error: ${err.message}`);
  process.exit(1);
});
