// Mensaje del chat de un evento. Solo lo leen y escriben el organizador y los inscritos
// (lo comprueba services/chat.service.js). El borrado es lógico: el mensaje sigue en la colección
// para moderación, pero la API deja de enviar su texto.
const mongoose = require('mongoose');

const MAX_TEXTO_MENSAJE = 500;

const mensajeSchema = new mongoose.Schema(
  {
    evento: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Evento',
      required: [true, 'El evento es obligatorio'],
    },
    autor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: [true, 'El autor es obligatorio'],
    },
    texto: {
      type: String,
      required: [true, 'El mensaje no puede estar vacío'],
      validate: {
        // Se cuentan caracteres reales (puntos de código), igual que el contador del frontend
        validator: (valor) => [...valor].length <= MAX_TEXTO_MENSAJE,
        message: `El mensaje no puede superar los ${MAX_TEXTO_MENSAJE} caracteres`,
      },
    },
    borrado: { type: Boolean, default: false },
    borradoPor: { type: mongoose.Schema.Types.ObjectId, ref: 'Usuario', default: undefined },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

// Historial de un evento, del más reciente al más antiguo. El _id crece con el tiempo y es único,
// así que sirve de cursor estable para paginar hacia atrás aunque dos mensajes compartan milisegundo.
mensajeSchema.index({ evento: 1, _id: -1 });

module.exports = mongoose.model('Mensaje', mensajeSchema, 'mensajes');
module.exports.MAX_TEXTO_MENSAJE = MAX_TEXTO_MENSAJE;
