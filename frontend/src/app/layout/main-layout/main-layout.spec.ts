import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { MainLayoutComponent } from './main-layout';
import { AuthService } from '../../core/services/auth';

describe('MainLayoutComponent', () => {
  let component: MainLayoutComponent;
  let fixture: ComponentFixture<MainLayoutComponent>;

  beforeEach(async () => {
    // El <app-header> hijo necesita el estado de la sesión
    const authSpy = { estaAutenticado: signal(false), usuario: signal(null), logout: () => {} };

    await TestBed.configureTestingModule({
      imports: [MainLayoutComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authSpy }]
    }).compileComponents();

    fixture = TestBed.createComponent(MainLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('debe contener el header, el contenedor principal con router-outlet, el footer y los avisos', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-header')).toBeTruthy();
    expect(compiled.querySelector('main.contenido-principal')).toBeTruthy();
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
    expect(compiled.querySelector('app-footer')).toBeTruthy();
    expect(compiled.querySelector('app-toasts')).toBeTruthy();
  });

  it('ofrece un enlace para saltar al contenido principal', () => {
    const enlace = (fixture.nativeElement as HTMLElement).querySelector('a.saltar-contenido');
    expect(enlace?.getAttribute('href')).toBe('#contenido');
  });
});
