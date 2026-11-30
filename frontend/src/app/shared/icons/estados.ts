// Icono de cada estado de un evento y de la relación del usuario con él (insignias).
import { EstadoEvento } from '../../core/utils/evento.utils';
import { NombreIcono } from './iconos';

export const ICONO_ESTADO: Record<EstadoEvento, NombreIcono> = {
  abierto: 'plaza-libre',
  completo: 'completo',
  finalizado: 'reloj',
  cancelado: 'cancelar',
};

export const ICONO_ORGANIZADOR: NombreIcono = 'organizador';
export const ICONO_INSCRITO: NombreIcono = 'exito';
