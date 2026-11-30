import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RegistroComponent } from './registro';
import { AuthService } from '../core/services/auth';

describe('RegistroComponent', () => {
  let component: RegistroComponent;
  let fixture: ComponentFixture<RegistroComponent>;
  let authSpy: { registrarUsuario: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    authSpy = { registrarUsuario: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [RegistroComponent],
      providers: [{ provide: AuthService, useValue: authSpy }, provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(RegistroComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  });

  const rellenar = (password = 'secreto123', confirmacion = password) => {
    component.registroForm.controls.nombre.setValue('Yoel');
    component.registroForm.controls.email.setValue('yoel@ull.edu.es');
    component.registroForm.controls.password.setValue(password);
    component.registroForm.controls.confirmPassword.setValue(confirmacion);
  };

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('debe invalidar el formulario si las contraseñas no coinciden (mismatch)', () => {
    rellenar('secreto123', 'secreto456');
    expect(component.registroForm.valid).toBe(false);
    expect(component.registroForm.hasError('mismatch')).toBe(true);
  });

  it('debe validar el formulario si los datos son correctos y las contraseñas coinciden', () => {
    rellenar();
    expect(component.registroForm.valid).toBe(true);
    expect(component.registroForm.hasError('mismatch')).toBe(false);
  });

  it('exige el nombre', () => {
    rellenar();
    component.registroForm.controls.nombre.setValue('');
    expect(component.registroForm.valid).toBe(false);
  });

  it('envía nombre, email y password (sin confirmPassword) y navega al onboarding', () => {
    rellenar();
    authSpy.registrarUsuario.mockReturnValue(of({ token: 'token-nuevo-123', usuario: {} }));

    component.onSubmit();

    expect(authSpy.registrarUsuario).toHaveBeenCalledWith({
      nombre: 'Yoel',
      email: 'yoel@ull.edu.es',
      password: 'secreto123'
    });
    expect(router.navigate).toHaveBeenCalledWith(['/onboarding']);
  });

  it('muestra el error del backend junto al formulario si el registro falla', () => {
    rellenar();
    authSpy.registrarUsuario.mockReturnValue(
      throwError(() => ({ status: 409, mensaje: 'Ya existe un usuario registrado con ese email' }))
    );

    component.onSubmit();
    fixture.detectChanges();

    expect(component.errorMensaje()).toBe('Ya existe un usuario registrado con ese email');
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.enviando()).toBe(false);
  });

  it('marca el campo concreto si el backend devuelve detalles', () => {
    rellenar();
    authSpy.registrarUsuario.mockReturnValue(
      throwError(() => ({ status: 400, mensaje: 'Los datos enviados no son válidos', detalles: { email: 'El email no tiene un formato válido' } }))
    );

    component.onSubmit();

    expect(component.registroForm.controls.email.getError('servidor')).toBe('El email no tiene un formato válido');
  });
});
