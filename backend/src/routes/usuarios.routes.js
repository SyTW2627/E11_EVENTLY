// Rutas del usuario autenticado: perfil, eventos que organiza y eventos en los que está inscrito.
const express = require('express');
const router = express.Router();
const usuariosController = require('../controllers/usuarios.controller');
const { verificarToken } = require('../middlewares/autenticacion');

router.use(verificarToken);

// GET: datos del usuario de la sesión
router.get('/me', usuariosController.perfil);

// PUT: edición parcial del perfil (nombre, nivel y preferencias)
router.put('/me', usuariosController.editarPerfil);

// GET: eventos que organiza el usuario (incluye cancelados y terminados)
router.get('/me/eventos', usuariosController.misEventos);

// GET: eventos en los que está inscrito el usuario como participante
router.get('/me/inscripciones', usuariosController.misInscripciones);

// GET: eventos del usuario (organiza o inscrito, no cancelados) en la cuadrícula de un mes (?mes=YYYY-MM)
router.get('/me/calendario', usuariosController.calendario);

module.exports = router;
