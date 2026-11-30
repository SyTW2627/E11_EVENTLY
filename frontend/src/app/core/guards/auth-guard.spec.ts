import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard, invitadoGuard } from './auth-guard';
import { AuthService } from '../services/auth';

describe('Guards de autenticación', () => {
  let authServiceSpy: { haySesionVigente: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    authServiceSpy = { haySesionVigente: vi.fn() };
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authServiceSpy }, provideRouter([])]
    });
  });

  const ejecutar = (guard: typeof authGuard, url = '/perfil') =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot)
    );

  it('authGuard permite el acceso si hay sesión vigente', () => {
    authServiceSpy.haySesionVigente.mockReturnValue(true);
    expect(ejecutar(authGuard)).toBe(true);
  });

  it('authGuard redirige al login recordando la ruta si no hay sesión', () => {
    authServiceSpy.haySesionVigente.mockReturnValue(false);
    const resultado = ejecutar(authGuard, '/eventos/nuevo') as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/login?redirect=%2Feventos%2Fnuevo');
  });

  it('invitadoGuard deja entrar al login sin sesión', () => {
    authServiceSpy.haySesionVigente.mockReturnValue(false);
    expect(ejecutar(invitadoGuard)).toBe(true);
  });

  it('invitadoGuard manda a los eventos si ya hay sesión', () => {
    authServiceSpy.haySesionVigente.mockReturnValue(true);
    const resultado = ejecutar(invitadoGuard) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/eventos');
  });
});
