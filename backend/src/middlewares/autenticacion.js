// Middlewares de autenticación con JWT.
// El token se envía en la cabecera "Authorization: Bearer <token>" y su payload es
// { usuario: { id, email, rol } }. Los errores pasan al gestor común como ErrorApi.
const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const ErrorApi = require('../utils/ErrorApi');

// Devuelve el token de la cabecera, o null si no se ha enviado.
function extraerToken(req) {
  const cabecera = req.header('Authorization');
  if (!cabecera) return null;
  return cabecera.startsWith('Bearer ') ? cabecera.slice(7).trim() : cabecera.trim();
}

// Verifica el token y deja sus datos en req.usuario. Un token inválido o caducado es un 401
// para que el cliente sepa que debe cerrar la sesión y volver a identificarse.
function decodificar(token) {
  try {
    return jwt.verify(token, jwtSecret).usuario;
  } catch (err) {
    const mensaje =
      err.name === 'TokenExpiredError'
        ? 'La sesión ha caducado. Vuelve a iniciar sesión.'
        : 'Token inválido. Vuelve a iniciar sesión.';
    throw new ErrorApi(401, mensaje);
  }
}

// Exige un token válido.
function verificarToken(req, res, next) {
  const token = extraerToken(req);
  if (!token) {
    return next(new ErrorApi(401, 'Acceso denegado. Se requiere token de autenticación.'));
  }
  try {
    req.usuario = decodificar(token);
    next();
  } catch (err) {
    next(err);
  }
}

// Permite el acceso sin token (por ejemplo, el tablón público). Si se envía un token, debe ser
// válido: así el cliente se entera de que su sesión ha caducado.
function autenticacionOpcional(req, res, next) {
  const token = extraerToken(req);
  if (!token) return next();
  try {
    req.usuario = decodificar(token);
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { verificarToken, autenticacionOpcional, decodificar };
