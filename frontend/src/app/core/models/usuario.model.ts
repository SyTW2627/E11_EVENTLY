// Contrato de los datos de usuario que devuelve la API (backend/src/models/Usuario.js).
import { Disciplina, Nivel } from './dominio';

export interface Usuario {
  _id: string;
  nombre: string;
  email: string;
  nivel: Nivel;
  preferencias?: {
    disciplinas?: Disciplina[];
    zona?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

// Datos públicos de un usuario dentro de un evento (solo id y nombre).
export interface UsuarioPublico {
  _id: string;
  nombre: string;
}

export interface Credenciales {
  email: string;
  password: string;
}

export interface DatosRegistro extends Credenciales {
  nombre?: string;
}

export interface RespuestaAuth {
  mensaje: string;
  token: string;
  usuario: Usuario;
}

export interface CambiosPerfil {
  nombre?: string;
  nivel?: Nivel;
  preferencias?: {
    disciplinas?: Disciplina[];
    zona?: string;
  };
}

export interface RespuestaPerfil {
  mensaje?: string;
  usuario: Usuario;
}
