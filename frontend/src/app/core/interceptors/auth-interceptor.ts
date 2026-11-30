import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth';
import { environment } from '../../../environments/environment';

// Añade el JWT a las peticiones dirigidas a nuestra API (nunca a otros dominios).
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = inject(AuthService).getToken();
  const esNuestraApi = req.url.startsWith(environment.apiUrl);

  if (token && esNuestraApi) {
    return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
  }
  return next(req);
};
