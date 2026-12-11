// Lógica de negocio del usuario autenticado: perfil y listados de sus eventos.
const Usuario = require('../models/Usuario');
const Evento = require('../models/Evento');
const ErrorApi = require('../utils/ErrorApi');
const { obtenerUsuarioAutenticado } = require('./eventos.service');
const { rangoCuadricula } = require('../utils/calendario');

// Campos del perfil que el usuario puede cambiar. El email y la contraseña quedan fuera.
const CAMPOS_PERFIL = ['nombre', 'nivel', 'preferencias'];
const CAMPOS_PREFERENCIAS = ['disciplinas', 'zona'];
const CAMPOS_USUARIO_PUBLICOS = 'nombre';

const esObjetoPlano = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);

async function buscarUsuarioCompleto(datosToken) {
  const { _id } = await obtenerUsuarioAutenticado(datosToken);
  const usuario = await Usuario.findById(_id);
  if (!usuario) {
    throw new ErrorApi(401, 'El usuario de la sesión ya no existe. Vuelve a iniciar sesión.');
  }
  return usuario;
}

// GET /api/users/me
async function obtenerPerfil(datosToken) {
  const usuario = await buscarUsuarioCompleto(datosToken);
  return usuario.toJSON();
}

// PUT /api/users/me: edición parcial. Las validaciones de cada campo son las del modelo.
async function editarPerfil(cuerpo, datosToken) {
  const usuario = await buscarUsuarioCompleto(datosToken);
  if (!esObjetoPlano(cuerpo)) {
    throw new ErrorApi(400, 'El cuerpo de la petición debe ser un objeto');
  }

  const campos = CAMPOS_PERFIL.filter((campo) => Object.hasOwn(cuerpo, campo));
  if (campos.length === 0) {
    throw new ErrorApi(400, `No se ha enviado ningún campo editable. Campos permitidos: ${CAMPOS_PERFIL.join(', ')}`);
  }

  for (const campo of campos) {
    if (campo === 'preferencias') {
      if (!esObjetoPlano(cuerpo.preferencias)) {
        throw new ErrorApi(400, 'Los datos enviados no son válidos', {
          preferencias: 'Las preferencias deben ser un objeto con disciplinas y zona',
        });
      }
      for (const subcampo of CAMPOS_PREFERENCIAS) {
        if (Object.hasOwn(cuerpo.preferencias, subcampo)) {
          usuario.set(`preferencias.${subcampo}`, cuerpo.preferencias[subcampo]);
        }
      }
    } else {
      usuario.set(campo, typeof cuerpo[campo] === 'string' ? cuerpo[campo].trim() : cuerpo[campo]);
    }
  }

  await usuario.save();
  return usuario.toJSON();
}

// Consulta común de los listados del perfil: sin comentarios y con nombres públicos.
function consultarEventos(filtro) {
  return Evento.find(filtro)
    .select('-comentarios')
    .populate('organizador', CAMPOS_USUARIO_PUBLICOS)
    .populate('inscritos.usuario', CAMPOS_USUARIO_PUBLICOS)
    .sort({ fechaInicio: -1 })
    .limit(100);
}

// GET /api/users/me/eventos: todos los eventos que organiza, también cancelados y terminados.
async function listarEventosOrganizados(datosToken) {
  const { _id } = await obtenerUsuarioAutenticado(datosToken);
  return consultarEventos({ organizador: _id });
}

// GET /api/users/me/inscripciones: eventos en los que participa sin ser el organizador.
async function listarInscripciones(datosToken) {
  const { _id } = await obtenerUsuarioAutenticado(datosToken);
  return consultarEventos({ 'inscritos.usuario': _id, organizador: { $ne: _id } });
}

// GET /api/users/me/calendario?mes=YYYY-MM: eventos no cancelados que el usuario organiza o en los que
// está inscrito y que empiezan dentro de la cuadrícula del mes (con un día de margen por zona horaria).
// Formato ligero: sin inscritos ni descripción, con el rol del usuario en cada evento.
async function calendario(mes, datosToken) {
  const { _id } = await obtenerUsuarioAutenticado(datosToken);
  const rango = rangoCuadricula(mes);

  const eventos = await Evento.find({
    estado: { $ne: 'cancelado' },
    fechaInicio: { $gte: rango.desde, $lt: rango.hasta },
    $or: [{ organizador: _id }, { 'inscritos.usuario': _id }],
  })
    .select('titulo disciplina ubicacion.instalacion ubicacion.zona fechaInicio fechaFin estado organizador')
    .sort({ fechaInicio: 1 })
    .limit(500)
    .lean();

  const ahora = Date.now();
  return {
    mes: rango.mes,
    desde: rango.desde.toISOString(),
    hasta: rango.hasta.toISOString(),
    eventos: eventos.map((evento) => ({
      _id: String(evento._id),
      titulo: evento.titulo,
      disciplina: evento.disciplina,
      ubicacion: { instalacion: evento.ubicacion?.instalacion, zona: evento.ubicacion?.zona },
      fechaInicio: evento.fechaInicio,
      fechaFin: evento.fechaFin,
      finalizado: new Date(evento.fechaFin).getTime() <= ahora,
      rol: String(evento.organizador) === String(_id) ? 'organizador' : 'inscrito',
    })),
  };
}

module.exports = {
  calendario,
  obtenerPerfil,
  editarPerfil,
  listarEventosOrganizados,
  listarInscripciones,
};
