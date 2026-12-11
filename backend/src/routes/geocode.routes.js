// Geocodificación de direcciones para colocar los eventos en el mapa.
const express = require('express');
const router = express.Router();
const { verificarToken } = require('../middlewares/autenticacion');
const geocodificacion = require('../services/geocodificacion.service');
const { Limitador, comprobarLimite } = require('../utils/limitador');

// Además de la cola global de 1 petición/segundo hacia Nominatim, cada usuario tiene su propio límite.
const limitePorUsuario = new Limitador({ maximo: 30, ventanaMs: 60 * 1000 });

// GET /api/geocode?q=texto (requiere sesión: solo se usa al publicar o editar un evento)
router.get('/', verificarToken, async (req, res) => {
  const clave = String(req.usuario?.id ?? req.usuario?.email ?? req.ip);
  comprobarLimite(limitePorUsuario, clave, res, 'Has hecho demasiadas búsquedas de direcciones.');
  const { resultados, cache } = await geocodificacion.buscar(req.query.q);
  res.set('Cache-Control', 'private, max-age=3600');
  res.status(200).json({ resultados, cache });
});

router.limitePorUsuario = limitePorUsuario;

module.exports = router;
