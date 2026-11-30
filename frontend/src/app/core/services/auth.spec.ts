import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthService, caducidadToken } from './auth';

// JWT de prueba (sin firma real) con la caducidad indicada en segundos desde ahora
function tokenQueCaducaEn(segundos: number): string {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + segundos }));
  return `cabecera.${payload}.firma`;
}

const usuario = { _id: 'u1', nombre: 'Yoel Pérez', email: 'yoel@ull.edu.es', nivel: 'intermedio' as const };

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  // Verificamos que no queden peticiones HTTP colgadas después de cada test
  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('debe crearse correctamente', () => {
    expect(service).toBeTruthy();
  });

  it('debe enviar un POST a /api/auth/register y guardar la sesión devuelta', () => {
    const datos = { nombre: 'Yoel', email: 'yoel@ull.edu.es', password: 'secreto123' };
    const token = tokenQueCaducaEn(3600);

    service.registrarUsuario(datos).subscribe();

    const req = httpMock.expectOne('/api/auth/register');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(datos);
    req.flush({ mensaje: 'ok', token, usuario });

    expect(service.getToken()).toBe(token);
    expect(service.usuario()?.nombre).toBe('Yoel Pérez');
    expect(service.estaAutenticado()).toBe(true);
    expect(localStorage.getItem('auth_token')).toBe(token);
  });

  it('debe enviar un POST a /api/auth/login con las credenciales', () => {
    const credenciales = { email: 'yoel@ull.edu.es', password: '123456' };

    service.iniciarSesion(credenciales).subscribe();

    const req = httpMock.expectOne('/api/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(credenciales);
    req.flush({ mensaje: 'ok', token: tokenQueCaducaEn(3600), usuario });
    expect(service.estaAutenticado()).toBe(true);
  });

  it('debe guardar el token en el localStorage (setToken)', () => {
    vi.spyOn(Storage.prototype, 'setItem');
    service.setToken('mi-token-seguro');
    expect(Storage.prototype.setItem).toHaveBeenCalledWith('auth_token', 'mi-token-seguro');
    expect(service.getToken()).toBe('mi-token-seguro');
  });

  it('debe recuperar la sesión guardada al crearse', () => {
    const token = tokenQueCaducaEn(3600);
    localStorage.setItem('auth_token', token);
    localStorage.setItem('auth_usuario', JSON.stringify(usuario));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const nuevo = TestBed.inject(AuthService);

    expect(nuevo.getToken()).toBe(token);
    expect(nuevo.usuario()?.email).toBe('yoel@ull.edu.es');
  });

  it('debe eliminar el token y el usuario al hacer logout()', () => {
    service.setToken(tokenQueCaducaEn(3600));
    service.actualizarUsuario(usuario);

    service.logout();

    expect(localStorage.getItem('auth_token')).toBeNull();
    expect(localStorage.getItem('auth_usuario')).toBeNull();
    expect(service.estaAutenticado()).toBe(false);
    expect(service.usuario()).toBeNull();
  });

  it('considera caducada una sesión cuyo token ya expiró y la limpia', () => {
    service.setToken(tokenQueCaducaEn(-60));
    expect(service.estaAutenticado()).toBe(false);
    expect(service.haySesionVigente()).toBe(false);
    expect(service.getToken()).toBeNull();
  });

  it('caducidadToken devuelve null si el token no es un JWT legible', () => {
    expect(caducidadToken('no-es-un-jwt')).toBeNull();
  });
});
