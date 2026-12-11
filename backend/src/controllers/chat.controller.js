// Controladores del chat de un evento (/api/events/:id/mensajes).
// Tras escribir en la base de datos se reenvía el cambio a la sala de Socket.IO del evento.
const chatService = require('../services/chat.service');
const tiempoReal = require('../realtime/chat.socket');

// GET /api/events/:id/mensajes?antes=<idMensaje>&limite=20
async function listar(req, res) {
  const resultado = await chatService.listarMensajes(req.params.id, req.query, req.usuario);
  res.status(200).json(resultado);
}

// POST /api/events/:id/mensajes { texto }
async function publicar(req, res) {
  let mensaje;
  try {
    mensaje = await chatService.publicarMensaje(req.params.id, req.body, req.usuario);
  } catch (err) {
    if (err.reintentarEn) res.set('Retry-After', String(err.reintentarEn));
    throw err;
  }
  tiempoReal.emitirMensaje(req.params.id, mensaje);
  res.status(201).json({ mensaje });
}

// DELETE /api/events/:id/mensajes/:mensajeId
async function borrar(req, res) {
  const borrado = await chatService.borrarMensaje(req.params.id, req.params.mensajeId, req.usuario);
  tiempoReal.emitirBorrado(req.params.id, borrado._id);
  res.status(200).json({ mensaje: 'Mensaje eliminado', borrado });
}

module.exports = { listar, publicar, borrar };
