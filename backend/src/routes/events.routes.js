const express = require('express');
const router = express.Router();
const eventosController = require('../controllers/eventos.controller');
const chatController = require('../controllers/chat.controller');
const { verificarToken, autenticacionOpcional } = require('../middlewares/autenticacion');

// Lectura pública: el tablón y el detalle se pueden consultar sin sesión. Si se envía token,
// se usa para mostrar los comentarios a los inscritos.

// GET: Obtener eventos activos con paginación, búsqueda y filtros (SCRUM-83 y SCRUM-84)
router.get('/', autenticacionOpcional, eventosController.listar);

// GET: Detalle de un evento (SCRUM-49)
router.get('/:id', autenticacionOpcional, eventosController.detalle);

// Escritura: requiere sesión

// POST: Publicar un nuevo evento (SCRUM-53)
router.post('/', verificarToken, eventosController.crear);

// PUT: Edición parcial de un evento por su organizador (SCRUM-49)
router.put('/:id', verificarToken, eventosController.editar);

// DELETE: Cancelar un evento; no se borra, se marca como cancelado (SCRUM-49)
router.delete('/:id', verificarToken, eventosController.cancelar);

// POST: Inscribirse en un evento con control de aforo atómico (SCRUM-72)
router.post('/:id/inscripcion', verificarToken, eventosController.inscribirse);

// DELETE: Darse de baja de un evento (SCRUM-85 y SCRUM-86)
router.delete('/:id/inscripcion', verificarToken, eventosController.darseDeBaja);

// Chat del evento: solo el organizador y los inscritos (lo comprueba el servicio del chat)
router.get('/:id/mensajes', verificarToken, chatController.listar);
router.post('/:id/mensajes', verificarToken, chatController.publicar);
router.delete('/:id/mensajes/:mensajeId', verificarToken, chatController.borrar);

module.exports = router;
