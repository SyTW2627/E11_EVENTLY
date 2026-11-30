// Configuración de producción (ng build). La API se sirve en el mismo dominio que el frontend
// bajo /api (por ejemplo, detrás de un proxy inverso). Si se despliega en otro dominio, cambia
// apiUrl por la URL completa y añade el dominio del frontend a CORS_ORIGINS en el backend.
export const environment = {
  production: true,
  apiUrl: '/api',
};
