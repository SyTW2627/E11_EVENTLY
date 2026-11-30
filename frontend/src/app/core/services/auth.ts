import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { ApiService } from './api';
import { Credenciales, DatosRegistro, RespuestaAuth, Usuario } from '../models';

const CLAVE_TOKEN = 'auth_token';
const CLAVE_USUARIO = 'auth_usuario';

// Lee la fecha de caducidad (exp, en segundos) del payload de un JWT sin verificar la firma:
// la firma la comprueba el backend; aquí solo se evita usar una sesión ya caducada.
export function caducidadToken(token: string): number | null {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = JSON.parse(json).exp;
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

// Sesión del usuario: token JWT y datos básicos, persistidos en localStorage.
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private api = inject(ApiService);

  private readonly tokenActual = signal<string | null>(this.leer(CLAVE_TOKEN));
  private readonly usuarioActual = signal<Usuario | null>(this.leerUsuario());

  readonly usuario = this.usuarioActual.asReadonly();
  readonly estaAutenticado = computed(() => this.tokenVigente(this.tokenActual()));

  // PETICIONES AL BACKEND

  registrarUsuario(datos: DatosRegistro): Observable<RespuestaAuth> {
    return this.api.post<RespuestaAuth>('auth/register', datos).pipe(tap((res) => this.guardarSesion(res)));
  }

  iniciarSesion(credenciales: Credenciales): Observable<RespuestaAuth> {
    return this.api.post<RespuestaAuth>('auth/login', credenciales).pipe(tap((res) => this.guardarSesion(res)));
  }

  // GESTIÓN DE LA SESIÓN

  setToken(token: string): void {
    this.escribir(CLAVE_TOKEN, token);
    this.tokenActual.set(token);
  }

  getToken(): string | null {
    return this.tokenActual();
  }

  // Actualiza los datos guardados del usuario (por ejemplo, tras editar el perfil).
  actualizarUsuario(usuario: Usuario): void {
    this.escribir(CLAVE_USUARIO, JSON.stringify(usuario));
    this.usuarioActual.set(usuario);
  }

  // Comprueba que exista token y que no haya caducado. Si ha caducado, limpia la sesión.
  haySesionVigente(): boolean {
    const vigente = this.tokenVigente(this.tokenActual());
    if (!vigente && this.tokenActual()) this.logout();
    return vigente;
  }

  logout(): void {
    this.borrar(CLAVE_TOKEN);
    this.borrar(CLAVE_USUARIO);
    this.tokenActual.set(null);
    this.usuarioActual.set(null);
  }

  private guardarSesion(respuesta: RespuestaAuth): void {
    if (respuesta?.token) this.setToken(respuesta.token);
    if (respuesta?.usuario) this.actualizarUsuario(respuesta.usuario);
  }

  private tokenVigente(token: string | null): boolean {
    if (!token) return false;
    const caducidad = caducidadToken(token);
    // Un token sin exp legible se deja pasar: si no es válido, el backend responderá 401.
    return caducidad === null || caducidad > Date.now();
  }

  private leerUsuario(): Usuario | null {
    const guardado = this.leer(CLAVE_USUARIO);
    if (!guardado) return null;
    try {
      return JSON.parse(guardado) as Usuario;
    } catch {
      return null;
    }
  }

  // localStorage puede no estar disponible (modo privado estricto): se ignoran sus errores.
  private leer(clave: string): string | null {
    try {
      return localStorage.getItem(clave);
    } catch {
      return null;
    }
  }

  private escribir(clave: string, valor: string): void {
    try {
      localStorage.setItem(clave, valor);
    } catch {
      /* sin persistencia: la sesión dura lo que la pestaña */
    }
  }

  private borrar(clave: string): void {
    try {
      localStorage.removeItem(clave);
    } catch {
      /* nada que borrar */
    }
  }
}
