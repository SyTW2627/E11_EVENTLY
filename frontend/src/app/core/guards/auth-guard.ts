import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth';

// Rutas que exigen sesión. Si no hay sesión vigente, lleva al login recordando a dónde se quería ir.
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.haySesionVigente()) {
    return true;
  }
  return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
};

// Rutas solo para invitados (login y registro): con sesión abierta no tienen sentido.
export const invitadoGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.haySesionVigente() ? router.createUrlTree(['/eventos']) : true;
};
