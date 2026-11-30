import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HttpRequest } from '@angular/common/http';
import { of } from 'rxjs';
import { authInterceptor } from './auth-interceptor';
import { AuthService } from '../services/auth';

describe('AuthInterceptor', () => {
  let authServiceSpy: any;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { getToken: vi.fn() } }]
    });
    authServiceSpy = TestBed.inject(AuthService) as any;
  });

  function interceptar(url: string): HttpRequest<unknown> {
    const nextSpy = vi.fn().mockReturnValue(of(null));
    TestBed.runInInjectionContext(() => authInterceptor(new HttpRequest('GET', url), nextSpy));
    return nextSpy.mock.lastCall![0] as HttpRequest<unknown>;
  }

  it('debe añadir la cabecera Authorization con el token si existe', () => {
    authServiceSpy.getToken.mockReturnValue('token-jwt-12345');
    const peticion = interceptar('/api/events');
    expect(peticion.headers.get('Authorization')).toBe('Bearer token-jwt-12345');
  });

  it('debe dejar la petición intacta si no hay token', () => {
    authServiceSpy.getToken.mockReturnValue(null);
    expect(interceptar('/api/events').headers.has('Authorization')).toBe(false);
  });

  it('no debe enviar el token a dominios externos', () => {
    authServiceSpy.getToken.mockReturnValue('token-jwt-12345');
    expect(interceptar('https://fonts.googleapis.com/css').headers.has('Authorization')).toBe(false);
  });
});
