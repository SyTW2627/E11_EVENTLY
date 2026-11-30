import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { throwError } from 'rxjs';
import { errorInterceptor, normalizarError } from './error-interceptor';
import { AuthService } from '../services/auth';
import { ToastService } from '../services/toast';
import { ErrorApp } from '../models';

describe('errorInterceptor', () => {
  let auth: { getToken: ReturnType<typeof vi.fn>; logout: ReturnType<typeof vi.fn> };
  let router: { url: string; navigate: ReturnType<typeof vi.fn> };
  let toast: { info: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = { getToken: vi.fn().mockReturnValue('token'), logout: vi.fn() };
    router = { url: '/perfil', navigate: vi.fn() };
    toast = { info: vi.fn(), error: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast },
      ],
    });
  });

  // Ejecuta el interceptor con una respuesta de error y devuelve el error que recibe el componente
  function responderCon(url: string, status: number, error: unknown = null): ErrorApp {
    let recibido!: ErrorApp;
    const next = () => throwError(() => new HttpErrorResponse({ status, error, url }));
    TestBed.runInInjectionContext(() =>
      errorInterceptor(new HttpRequest('GET', url), next).subscribe({ error: (e) => (recibido = e) })
    );
    return recibido;
  }

  it('ante un 401 en una ruta protegida cierra la sesión y lleva al login recordando la página', () => {
    const error = responderCon('/api/users/me', 401, { mensaje: 'La sesión ha caducado. Vuelve a iniciar sesión.' });

    expect(auth.logout).toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledWith('La sesión ha caducado. Vuelve a iniciar sesión.');
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { redirect: '/perfil' } });
    expect(error.status).toBe(401);
  });

  it('un 401 del login son credenciales incorrectas: no cierra sesión ni redirige', () => {
    const error = responderCon('/api/auth/login', 401, { mensaje: 'Credenciales incorrectas' });

    expect(auth.logout).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(error.mensaje).toBe('Credenciales incorrectas');
  });

  it('conserva el mensaje y los detalles de un 409 del backend', () => {
    const error = responderCon('/api/events/1/inscripcion', 409, { mensaje: 'El evento está completo' });
    expect(error).toEqual({ status: 409, mensaje: 'El evento está completo' });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('muestra un aviso global ante errores de red y oculta los detalles de los 500', () => {
    const red = responderCon('/api/events', 0);
    expect(red.mensaje).toMatch(/No se puede conectar con el servidor/);

    const servidor = responderCon('/api/events', 500, { mensaje: 'stack interno' });
    expect(servidor.mensaje).not.toContain('stack');
    expect(toast.error).toHaveBeenCalledTimes(2);
  });

  it('normalizarError usa mensajes por defecto en español según el código', () => {
    expect(normalizarError(new HttpErrorResponse({ status: 403 })).mensaje).toBe(
      'No tienes permiso para realizar esta acción.'
    );
    expect(normalizarError(new HttpErrorResponse({ status: 404 })).mensaje).toBe('No hemos encontrado lo que buscas.');
    const conDetalles = normalizarError(
      new HttpErrorResponse({ status: 400, error: { mensaje: 'Datos no válidos', detalles: { titulo: 'Obligatorio' } } })
    );
    expect(conDetalles.detalles).toEqual({ titulo: 'Obligatorio' });
  });
});
