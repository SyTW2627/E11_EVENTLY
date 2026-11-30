// Configuración de desarrollo (ng serve). Las peticiones a /api las reenvía el proxy de Angular
// (proxy.conf.json) al backend en http://localhost:3000, así que no hace falta CORS.
export const environment = {
  production: false,
  apiUrl: '/api',
};
