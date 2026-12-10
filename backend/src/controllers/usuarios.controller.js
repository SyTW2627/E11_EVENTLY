// Controladores del usuario autenticado.
const usuariosService = require('../services/usuarios.service');

// GET /api/users/me
async function perfil(req, res) {
  const usuario = await usuariosService.obtenerPerfil(req.usuario);
  res.status(200).json({ usuario });
}

// PUT /api/users/me
async function editarPerfil(req, res) {
  const usuario = await usuariosService.editarPerfil(req.body, req.usuario);
  res.status(200).json({ mensaje: 'Perfil actualizado correctamente', usuario });
}

// GET /api/users/me/eventos
async function misEventos(req, res) {
  const eventos = await usuariosService.listarEventosOrganizados(req.usuario);
  res.status(200).json({ eventos });
}

// GET /api/users/me/inscripciones
async function misInscripciones(req, res) {
  const eventos = await usuariosService.listarInscripciones(req.usuario);
  res.status(200).json({ eventos });
}

// GET /api/users/me/calendario?mes=YYYY-MM
async function calendario(req, res) {
  const resultado = await usuariosService.calendario(req.query.mes, req.usuario);
  res.status(200).json(resultado);
}

module.exports = { perfil, editarPerfil, misEventos, misInscripciones, calendario };
