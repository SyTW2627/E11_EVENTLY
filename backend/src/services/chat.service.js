// Chat de los eventos: permisos, validación y persistencia. La API REST es la única vía de escritura;
// Socket.IO solo reparte lo que esta capa ya ha validado (ver realtime/chat.socket.js).
const Evento = require('../models/Evento');
const Mensaje = require('../models/Mensaje');
const ErrorApi = require('../utils/ErrorApi');
const { Limitador } = require('../utils/limitador');
const { obtenerUsuarioAutenticado } = require('./eventos.service');

const { MAX_TEXTO_MENSAJE } = Mensaje;
const ID_VALIDO = /^[0-9a-fA-F]{24}$/;
const LIMITE_POR_DEFECTO = 20;
const LIMITE_MAXIMO = 50;

// 10 mensajes por minuto y usuario (en todos los chats a la vez)
const limitadorMensajes = new Limitador({ maximo: 10, ventanaMs: 60_000 });

const esMismoUsuario = (a, b) => String(a) === String(b);

// Caracteres de control (salvo salto de línea y tabulador) y de formato bidireccional, que podrían
// usarse para descolocar o falsear el texto mostrado (p. ej. U+202E invierte el sentido de lectura).
const CARACTERES_PROHIBIDOS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F‎‏‪-‮⁦-⁩﻿]/g;

// Normaliza el texto de un mensaje o lanza 400. Nunca se interpreta como HTML: el frontend lo pinta
// con interpolación (escapado), así que no hace falta (ni conviene) transformar < o >.
function sanearTexto(texto) {
  if (typeof texto !== 'string') throw new ErrorApi(400, 'El mensaje debe ser un texto');
  const limpio = texto
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ')
    .replace(CARACTERES_PROHIBIDOS, '')
    .replace(/[  ]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!limpio) throw new ErrorApi(400, 'El mensaje no puede estar vacío');
  if ([...limpio].length > MAX_TEXTO_MENSAJE) {
    throw new ErrorApi(400, `El mensaje no puede superar los ${MAX_TEXTO_MENSAJE} caracteres`);
  }
  return limpio;
}

function validarId(id, que) {
  if (typeof id !== 'string' || !ID_VALIDO.test(id)) {
    throw new ErrorApi(400, `El id ${que} no tiene un formato válido`);
  }
}

// Motivo por el que el chat es de solo lectura, o null si se puede escribir.
function motivoSoloLectura(evento, ahora = Date.now()) {
  if (evento.estado === 'cancelado') return 'El evento está cancelado: el chat es de solo lectura.';
  if (evento.fechaFin.getTime() <= ahora) return 'El evento ya ha terminado: el chat es de solo lectura.';
  return null;
}

// Comprueba que quien llama es el organizador o un inscrito. Devuelve su rol y el estado del chat.
// 401 sin usuario válido, 400 id mal formado, 404 evento inexistente y 403 si no participa.
async function comprobarAcceso(eventoId, datosToken) {
  const usuario = await obtenerUsuarioAutenticado(datosToken);
  validarId(eventoId, 'del evento');
  const evento = await Evento.findById(eventoId).select('organizador inscritos.usuario estado fechaFin');
  if (!evento) throw new ErrorApi(404, 'El evento no existe');

  let rol = null;
  if (esMismoUsuario(evento.organizador, usuario._id)) rol = 'organizador';
  else if (evento.inscritos.some((i) => esMismoUsuario(i.usuario, usuario._id))) rol = 'inscrito';
  if (!rol) throw new ErrorApi(403, 'Inscríbete en el evento para participar en el chat');

  const motivo = motivoSoloLectura(evento);
  return { usuario, evento, rol, soloLectura: Boolean(motivo), motivoSoloLectura: motivo };
}

// Forma pública de un mensaje: el autor solo con id y nombre y, si está borrado, sin texto.
function formatearMensaje(mensaje, organizadorId) {
  const autor = mensaje.autor && mensaje.autor._id ? mensaje.autor : null;
  const idAutor = autor ? autor._id : mensaje.autor;
  return {
    _id: String(mensaje._id),
    evento: String(mensaje.evento),
    autor: { _id: String(idAutor), nombre: autor ? autor.nombre : 'Usuario eliminado' },
    texto: mensaje.borrado ? null : mensaje.texto,
    borrado: Boolean(mensaje.borrado),
    esOrganizador: esMismoUsuario(idAutor, organizadorId),
    createdAt: mensaje.createdAt,
  };
}

// GET: página de mensajes, de los más recientes a los más antiguos. ?antes=<idMensaje> pide los
// anteriores a ese mensaje (cursor). Incluye los borrados para que el cliente pueda mostrarlos.
async function listarMensajes(eventoId, { antes, limite } = {}, datosToken) {
  const acceso = await comprobarAcceso(eventoId, datosToken);

  let tamano = LIMITE_POR_DEFECTO;
  if (limite !== undefined) {
    tamano = Number(limite);
    if (!Number.isInteger(tamano) || tamano < 1) throw new ErrorApi(400, 'El límite debe ser un entero positivo');
    tamano = Math.min(tamano, LIMITE_MAXIMO);
  }
  const filtro = { evento: acceso.evento._id };
  if (antes !== undefined) {
    validarId(antes, 'del mensaje');
    filtro._id = { $lt: antes };
  }

  const encontrados = await Mensaje.find(filtro)
    .sort({ _id: -1 })
    .limit(tamano + 1)
    .populate('autor', 'nombre')
    .lean();
  const hayMas = encontrados.length > tamano;
  const pagina = encontrados.slice(0, tamano);

  return {
    mensajes: pagina.map((m) => formatearMensaje(m, acceso.evento.organizador)),
    hayMas,
    cursor: hayMas ? String(pagina.at(-1)._id) : null,
    soloLectura: acceso.soloLectura,
    motivoSoloLectura: acceso.motivoSoloLectura,
    rol: acceso.rol,
  };
}

// POST: publica un mensaje. Orden: permisos → texto → solo lectura → límite de frecuencia, para que
// un intento inválido no gaste cupo. Devuelve el mensaje y, aparte, los segundos de espera si se limita.
async function publicarMensaje(eventoId, cuerpo, datosToken) {
  const acceso = await comprobarAcceso(eventoId, datosToken);
  const texto = sanearTexto(cuerpo && cuerpo.texto);
  if (acceso.soloLectura) throw new ErrorApi(409, acceso.motivoSoloLectura);

  const { permitido, reintentarEnMs } = limitadorMensajes.consumir(String(acceso.usuario._id));
  if (!permitido) {
    const segundos = Math.max(1, Math.ceil(reintentarEnMs / 1000));
    const error = new ErrorApi(429, `Estás enviando mensajes muy rápido. Espera ${segundos} s.`);
    error.reintentarEn = segundos;
    throw error;
  }

  const mensaje = await Mensaje.create({ evento: acceso.evento._id, autor: acceso.usuario._id, texto });
  mensaje.autor = acceso.usuario; // ya tiene _id y nombre
  return formatearMensaje(mensaje.toObject(), acceso.evento.organizador);
}

// DELETE: borrado lógico. El autor borra los suyos y el organizador cualquiera (moderación), también
// con el chat en solo lectura.
async function borrarMensaje(eventoId, mensajeId, datosToken) {
  const acceso = await comprobarAcceso(eventoId, datosToken);
  validarId(mensajeId, 'del mensaje');
  const mensaje = await Mensaje.findOne({ _id: mensajeId, evento: acceso.evento._id });
  if (!mensaje || mensaje.borrado) throw new ErrorApi(404, 'El mensaje no existe');

  const esAutor = esMismoUsuario(mensaje.autor, acceso.usuario._id);
  if (!esAutor && acceso.rol !== 'organizador') {
    throw new ErrorApi(403, 'Solo puedes eliminar tus propios mensajes');
  }

  mensaje.borrado = true;
  mensaje.borradoPor = acceso.usuario._id;
  await mensaje.save();
  return { _id: String(mensaje._id), evento: String(mensaje.evento) };
}

module.exports = {
  MAX_TEXTO_MENSAJE,
  sanearTexto,
  comprobarAcceso,
  listarMensajes,
  publicarMensaje,
  borrarMensaje,
  limitadorMensajes,
};
