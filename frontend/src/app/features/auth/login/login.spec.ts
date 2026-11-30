import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LoginComponent } from './login';
import { AuthService } from '../../../core/services/auth';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let authServiceSpy: { iniciarSesion: ReturnType<typeof vi.fn> };
  let router: Router;
  let queryParams: Record<string, string>;

  beforeEach(async () => {
    authServiceSpy = { iniciarSesion: vi.fn() };
    queryParams = {};

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: ActivatedRoute, useValue: { snapshot: { get queryParamMap() { return convertToParamMap(queryParams); } } } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  });

  const rellenar = () => {
    component.loginForm.controls.email.setValue('yoel@ull.edu.es');
    component.loginForm.controls.password.setValue('123456');
  };

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('debe requerir un email válido y una contraseña', () => {
    const { email, password } = component.loginForm.controls;
    expect(component.loginForm.valid).toBe(false);

    email.setValue('correo-falso');
    password.setValue('');
    expect(email.valid).toBe(false);

    rellenar();
    expect(component.loginForm.valid).toBe(true);
  });

  it('no llama al backend si el formulario no es válido y marca los campos', () => {
    component.onSubmit();
    expect(authServiceSpy.iniciarSesion).not.toHaveBeenCalled();
    expect(component.loginForm.controls.email.touched).toBe(true);
  });

  it('debe llamar al backend y navegar a los eventos si los datos son correctos', () => {
    rellenar();
    authServiceSpy.iniciarSesion.mockReturnValue(of({ token: 't', usuario: { nombre: 'Yoel' } }));

    component.onSubmit();

    expect(authServiceSpy.iniciarSesion).toHaveBeenCalledWith({ email: 'yoel@ull.edu.es', password: '123456' });
    expect(router.navigateByUrl).toHaveBeenCalledWith('/eventos');
    expect(component.enviando()).toBe(false);
  });

  it('vuelve a la página que pedía el usuario (solo rutas internas)', () => {
    rellenar();
    authServiceSpy.iniciarSesion.mockReturnValue(of({ token: 't', usuario: { nombre: 'Yoel' } }));

    queryParams = { redirect: '/eventos/abc' };
    component.onSubmit();
    expect(router.navigateByUrl).toHaveBeenLastCalledWith('/eventos/abc');

    queryParams = { redirect: '//malicioso.example' };
    component.onSubmit();
    expect(router.navigateByUrl).toHaveBeenLastCalledWith('/eventos');
  });

  it('muestra el mensaje del backend si las credenciales son incorrectas', () => {
    rellenar();
    authServiceSpy.iniciarSesion.mockReturnValue(throwError(() => ({ status: 401, mensaje: 'Credenciales incorrectas' })));

    component.onSubmit();
    fixture.detectChanges();

    expect(component.errorMensaje()).toBe('Credenciales incorrectas');
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent).toContain(
      'Credenciales incorrectas'
    );
  });
});
