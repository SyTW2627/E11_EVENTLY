import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth';
import { ToastService } from '../services/toast';
import { ErrorApp } from '../models';

// Mensajes por defecto si el backend no envía uno propio.
const MENSAJES: Record<number, string> = {
  0: 'No se puede conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.',
  400: 'Revisa los datos del formulario.',
  401: 'Tu sesión ha caducado. Vuelve a iniciar sesión.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'No hemos encontrado lo que buscas.',
  409: 'No se ha podido completar la operación por un conflicto con el estado actual.',
  422: 'Revisa los datos del formulario.',
  500: 'Ha ocurrido un error en el servidor. Inténtalo de nuevo en unos minutos.',
};

// Las respuestas 401 de login y registro son credenciales incorrectas, no una sesión caducada.
const RUTAS_SIN_SESION = ['/auth/login', '/auth/register'];

// Convierte un HttpErrorResponse en un ErrorApp con un mensaje claro en español.
export function normalizarError(err: HttpErrorResponse): ErrorApp {
  const status = err.status ?? 0;
  const cuerpo = err.error && typeof err.error === 'object' ? err.error : {};
  const mensajeBackend = typeof cuerpo.mensaje === 'string' ? cuerpo.mensaje : undefined;

  // Los errores 5xx nunca muestran detalles internos
  if (status >= 500) return { status, mensaje: MENSAJES[500] };

  return {
    status,
    mensaje: mensajeBackend ?? MENSAJES[status] ?? 'Ha ocurrido un error inesperado.',
    ...(cuerpo.detalles && typeof cuerpo.detalles === 'object' ? { detalles: cuerpo.detalles } : {}),
  };
}

// Tratamiento común de errores HTTP:
//  - 401 en una ruta protegida: cierra la sesión y lleva al login conservando la página actual.
//  - Errores de red (status 0) y 5xx: aviso global, además del error que reciba el componente.
//  - Siempre se reenvía un ErrorApp para que cada pantalla muestre su estado de error.
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) return throwError(() => err);

      const error = normalizarError(err);
      const esRutaSinSesion = RUTAS_SIN_SESION.some((ruta) => req.url.endsWith(ruta));

      if (error.status === 401 && !esRutaSinSesion) {
        const habiaSesion = !!auth.getToken();
        auth.logout();
        if (habiaSesion) {
          toast.info(error.mensaje);
          const actual = router.url.split('?')[0];
          const redirect = actual && !actual.startsWith('/login') ? router.url : undefined;
          router.navigate(['/login'], { queryParams: redirect ? { redirect } : {} });
        }
      } else if (error.status === 0 || error.status >= 500) {
        toast.error(error.mensaje);
      }

      return throwError(() => error);
    })
  );
};
