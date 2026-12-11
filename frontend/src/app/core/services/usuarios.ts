import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api';
import { AuthService } from './auth';
import { CambiosPerfil, RespuestaListaEventos, RespuestaPerfil } from '../models';
import { RespuestaCalendario } from '../models/calendario.model';

// Acceso a /api/users/me: perfil del usuario de la sesión y sus eventos.
@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private api = inject(ApiService);
  private auth = inject(AuthService);

  // Al leer o guardar el perfil se refrescan también los datos de la sesión (nombre en la cabecera).
  perfil(): Observable<RespuestaPerfil> {
    return this.api.get<RespuestaPerfil>('users/me').pipe(tap((res) => this.auth.actualizarUsuario(res.usuario)));
  }

  editarPerfil(cambios: CambiosPerfil): Observable<RespuestaPerfil> {
    return this.api.put<RespuestaPerfil>('users/me', cambios).pipe(tap((res) => this.auth.actualizarUsuario(res.usuario)));
  }

  misEventos(): Observable<RespuestaListaEventos> {
    return this.api.get<RespuestaListaEventos>('users/me/eventos');
  }

  misInscripciones(): Observable<RespuestaListaEventos> {
    return this.api.get<RespuestaListaEventos>('users/me/inscripciones');
  }

  // Eventos (organizados e inscripciones, sin cancelados) de la cuadrícula de un mes: mes = 'YYYY-MM'
  calendario(mes: string): Observable<RespuestaCalendario> {
    return this.api.get<RespuestaCalendario>('users/me/calendario', { mes });
  }
}
