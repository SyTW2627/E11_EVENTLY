// Contrato del chat de un evento (GET/POST/DELETE /api/events/:id/mensajes y eventos de Socket.IO).

export interface MensajeChat {
  _id: string;
  evento: string;
  autor: { _id: string; nombre: string };
  texto: string | null; // null si está borrado
  borrado: boolean;
  esOrganizador: boolean;
  createdAt: string;
}

export interface RespuestaMensajes {
  mensajes: MensajeChat[]; // de los más recientes a los más antiguos
  hayMas: boolean;
  cursor: string | null;
  soloLectura: boolean;
  motivoSoloLectura: string | null;
  rol: 'organizador' | 'inscrito';
}

export interface RespuestaMensajeCreado {
  mensaje: MensajeChat;
}

export const MAX_TEXTO_MENSAJE = 500;
