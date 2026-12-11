// Tiempo real del chat con Socket.IO sobre el mismo servidor HTTP de Express.
// - El cliente se identifica con su JWT en el handshake (auth.token); sin token válido no conecta.
// - 'chat:unirse' { eventoId } → el servidor comprueba que participa y lo mete en la sala evento:<id>.
// - Tras cada POST/DELETE de la API se emite 'chat:mensaje' / 'chat:borrado' a la sala.
// - Al darse de baja se saca al usuario de la sala ('chat:expulsado'); al cancelar se avisa ('chat:estado').
const { Server } = require('socket.io');
const { corsOrigins } = require('../config/env');
const { decodificar } = require('../middlewares/autenticacion');
const chatService = require('../services/chat.service');

let io = null;

const sala = (eventoId) => `evento:${eventoId}`;
const salaUsuario = (usuarioId) => `usuario:${usuarioId}`;

function iniciar(servidorHttp) {
  io = new Server(servidorHttp, {
    cors: { origin: corsOrigins, methods: ['GET', 'POST'] },
    // Los mensajes del cliente son pequeños ({ eventoId }); se corta cualquier abuso de tamaño
    maxHttpBufferSize: 10_000,
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (typeof token !== 'string' || !token) return next(new Error('Se requiere token de autenticación'));
    try {
      socket.data.usuario = decodificar(token);
      next();
    } catch (err) {
      next(new Error(err.message));
    }
  });

  io.on('connection', (socket) => {
    const usuario = socket.data.usuario;
    if (usuario && usuario.id) socket.join(salaUsuario(usuario.id));

    socket.on('chat:unirse', async (datos, responder) => {
      const ack = typeof responder === 'function' ? responder : () => {};
      const eventoId = datos && datos.eventoId;
      try {
        const acceso = await chatService.comprobarAcceso(eventoId, usuario);
        await socket.join(sala(eventoId));
        ack({ ok: true, rol: acceso.rol, soloLectura: acceso.soloLectura });
      } catch (err) {
        ack({ ok: false, status: err.status || 500, mensaje: err.status ? err.message : 'No se pudo unir al chat' });
      }
    });

    socket.on('chat:salir', (datos) => {
      if (datos && typeof datos.eventoId === 'string') socket.leave(sala(datos.eventoId));
    });
  });

  return io;
}

// Las funciones de emisión no hacen nada si Socket.IO no está iniciado (tests de la API, scripts).
function emitirMensaje(eventoId, mensaje) {
  if (io) io.to(sala(eventoId)).emit('chat:mensaje', mensaje);
}

function emitirBorrado(eventoId, mensajeId) {
  if (io) io.to(sala(eventoId)).emit('chat:borrado', { _id: mensajeId, evento: String(eventoId) });
}

function emitirEstado(eventoId, estado) {
  if (io) io.to(sala(eventoId)).emit('chat:estado', { evento: String(eventoId), ...estado });
}

// Saca a un usuario de la sala de un evento en todas sus conexiones y se lo notifica.
function expulsar(eventoId, usuarioId) {
  if (!io) return;
  io.in(salaUsuario(usuarioId)).socketsLeave(sala(eventoId));
  io.to(salaUsuario(usuarioId)).emit('chat:expulsado', { evento: String(eventoId) });
}

async function cerrar() {
  if (io) await io.close();
  io = null;
}

module.exports = { iniciar, cerrar, emitirMensaje, emitirBorrado, emitirEstado, expulsar, sala };
