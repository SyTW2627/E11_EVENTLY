// Carga de variables de entorno desde el .env de la raíz del repositorio.
// Debe requerirse antes que cualquier otro módulo que lea process.env.
const path = require('path');
const dotenv = require('dotenv');

dotenv.config({
  path: path.resolve(__dirname, '../../../.env'),
  quiet: true,
});

const nodeEnv = process.env.NODE_ENV || 'development';

// En desarrollo y en los tests se admite un secreto por defecto para no bloquear el arranque;
// en producción es obligatorio definir JWT_SECRET.
const JWT_SECRET_DESARROLLO = 'secreto_temporal_evently_2026';
if (nodeEnv === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET es obligatorio en producción. Revisa el fichero .env');
}

// Orígenes que pueden llamar a la API desde el navegador, separados por comas.
const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:4200')
  .split(',')
  .map((origen) => origen.trim())
  .filter(Boolean);

// Geocodificación con Nominatim (OpenStreetMap). Su política de uso exige identificar la aplicación
// con un User-Agent propio y no superar 1 petición por segundo.
const nominatimUrl = (process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org').replace(/\/+$/, '');
const nominatimUserAgent =
  process.env.NOMINATIM_USER_AGENT ||
  'Evently/0.1 (proyecto academico SyTW ULL; https://github.com/SyTW2627/E11_EVENTLY)';

module.exports = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET || JWT_SECRET_DESARROLLO,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  corsOrigins,
  nominatimUrl,
  nominatimUserAgent,
};
