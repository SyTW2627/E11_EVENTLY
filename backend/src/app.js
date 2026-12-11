// Instancia de la aplicación Express. No arranca el servidor: eso lo hace server.js.
const express = require('express');
const cors = require('cors');
const { corsOrigins } = require('./config/env');
const ErrorApi = require('./utils/ErrorApi');

const app = express();

// Parseo del cuerpo de las peticiones en formato JSON
app.use(express.json());

// Solo los orígenes configurados en CORS_ORIGINS pueden llamar a la API desde el navegador.
// En desarrollo el frontend usa el proxy de Angular, así que las peticiones llegan sin CORS.
app.use(
  cors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Endpoint de comprobación (Health check)
app.get('/api/ping', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'API del servidor funcionando correctamente',
  });
});

// Rutas de la API
app.use('/api/events', require('./routes/events.routes'));
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/users', require('./routes/usuarios.routes'));
app.use('/api/geocode', require('./routes/geocode.routes'));

// Cualquier otra ruta de la API responde 404 en JSON
app.use('/api', (req, res, next) => {
  next(new ErrorApi(404, `No existe la ruta ${req.method} ${req.originalUrl}`));
});

// Gestor de errores común: siempre después de las rutas
app.use(require('./middlewares/gestorErrores'));

module.exports = app;
