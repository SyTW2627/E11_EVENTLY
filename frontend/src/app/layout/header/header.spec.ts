import { vi } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { Header } from './header';
import { AuthService } from '../../core/services/auth';
import { Usuario } from '../../core/models';

describe('HeaderComponent', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;
  let router: Router;
  const autenticado = signal(false);
  const usuario = signal<Usuario | null>(null);
  const authSpy = { estaAutenticado: autenticado, usuario, logout: vi.fn() };

  beforeEach(async () => {
    autenticado.set(false);
    usuario.set(null);
    authSpy.logout.mockClear();

    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [{ provide: AuthService, useValue: authSpy }, provideRouter([])]
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('isLoggedIn refleja el estado de la sesión', () => {
    expect(component.isLoggedIn).toBe(false);
    autenticado.set(true);
    expect(component.isLoggedIn).toBe(true);
  });

  it('debe mostrar "Iniciar sesión" y "Regístrate" si el usuario NO está logueado', () => {
    fixture.detectChanges();
    expect(texto()).toContain('Iniciar sesión');
    expect(texto()).toContain('Regístrate');
    expect(texto()).not.toContain('Salir');
  });

  it('debe mostrar la navegación privada y las iniciales del usuario si está logueado', () => {
    autenticado.set(true);
    usuario.set({ _id: 'u1', nombre: 'Carla Rivero', email: 'c@x.es', nivel: 'intermedio' });
    fixture.detectChanges();

    expect(texto()).toContain('Perfil');
    expect(texto()).toContain('Salir');
    expect(texto()).toContain('Publicar evento');
    expect(texto()).toContain('CR');
    expect(texto()).not.toContain('Iniciar sesión');
  });

  it('logout() cierra la sesión con el servicio y navega al login', () => {
    component.logout();
    expect(authSpy.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('el menú móvil se abre, refleja aria-expanded y se cierra con Escape', () => {
    autenticado.set(true);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const boton = el.querySelector('.boton-menu') as HTMLButtonElement;

    expect(boton.getAttribute('aria-expanded')).toBe('false');
    boton.click();
    fixture.detectChanges();
    expect(boton.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('#menu-movil')?.textContent).toContain('Publicar evento');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(el.querySelector('#menu-movil')).toBeNull();
  });
});
