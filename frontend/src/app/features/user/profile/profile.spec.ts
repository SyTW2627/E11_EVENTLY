import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { ProfileComponent } from './profile';
import { UsuariosService } from '../../../core/services/usuarios';
import { ToastService } from '../../../core/services/toast';
import { eventoDePrueba, usuarioDePrueba } from '../../../../testing/datos-prueba';

registerLocaleData(localeEs);

describe('ProfileComponent', () => {
  let fixture: ComponentFixture<ProfileComponent>;
  let component: ProfileComponent;
  let usuarios: Record<string, ReturnType<typeof vi.fn>>;
  let toast: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    usuarios = {
      perfil: vi.fn().mockReturnValue(of({ usuario: usuarioDePrueba({ preferencias: { disciplinas: ['padel'], zona: 'La Laguna' } }) })),
      editarPerfil: vi.fn(),
      misEventos: vi.fn().mockReturnValue(of({ eventos: [eventoDePrueba({ _id: 'o1', titulo: 'Mi pachanga' })] })),
      misInscripciones: vi.fn().mockReturnValue(of({ eventos: [] })),
      calendario: vi.fn().mockReturnValue(of({ mes: '2026-12', desde: '', hasta: '', eventos: [] })),
    };
    toast = { exito: vi.fn(), error: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'es' },
        { provide: UsuariosService, useValue: usuarios },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('carga el perfil real del usuario y rellena el formulario', () => {
    expect(usuarios['perfil']).toHaveBeenCalled();
    expect(component.profileForm.controls.nombre.value).toBe('Lucía Ortega');
    expect(component.profileForm.controls.disciplinas.value).toEqual(['padel']);
    expect(texto()).toContain('lucia@ull.edu.es');
    expect(component.iniciales()).toBe('LO');
  });

  it('el selector de apariencia cambia el tema al momento sin tocar el formulario', () => {
    const radios = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input[name="tema"]')];
    expect(radios.map((r) => r.value)).toEqual(['sistema', 'claro', 'oscuro']);
    radios[2].click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-tema')).toBe('oscuro');
    expect(component.profileForm.dirty).toBe(false);
    expect(texto()).toContain('Se guarda en este dispositivo');
    radios[0].click();
    expect(document.documentElement.hasAttribute('data-tema')).toBe(false);
    localStorage.clear();
  });

  it('valida el nombre', () => {
    component.profileForm.controls.nombre.setValue('A');
    expect(component.profileForm.controls.nombre.hasError('minlength')).toBe(true);
    component.onSubmit();
    expect(usuarios['editarPerfil']).not.toHaveBeenCalled();
  });

  it('guarda los cambios con PUT /users/me y avisa', () => {
    component.profileForm.controls.nivel.setValue('avanzado');
    component.alternarDisciplina('futbol');
    usuarios['editarPerfil'].mockReturnValue(of({ usuario: usuarioDePrueba({ nivel: 'avanzado' }) }));

    component.onSubmit();

    expect(usuarios['editarPerfil']).toHaveBeenCalledWith({
      nombre: 'Lucía Ortega',
      nivel: 'avanzado',
      preferencias: { disciplinas: ['padel', 'futbol'], zona: 'La Laguna' },
    });
    expect(toast['exito']).toHaveBeenCalledWith('Tus datos se han guardado.');
    expect(component.profileForm.dirty).toBe(false);
  });

  it('muestra el error si no se pueden guardar los cambios', () => {
    component.profileForm.markAsDirty();
    usuarios['editarPerfil'].mockReturnValue(throwError(() => ({ status: 500, mensaje: 'Ha ocurrido un error en el servidor.' })));
    component.onSubmit();
    fixture.detectChanges();
    expect(component.errorGuardado()).toBe('Ha ocurrido un error en el servidor.');
  });

  it('lista mis eventos organizados y, al cambiar de pestaña, mis inscripciones', () => {
    expect(texto()).toContain('Mi pachanga');
    component.pestana.set('inscripciones');
    fixture.detectChanges();
    expect(texto()).toContain('No te has apuntado a ningún evento');
  });

  it('las pestañas se manejan con las flechas del teclado', () => {
    component.alPulsarTecla(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(component.pestana()).toBe('inscripciones');
  });

  it('si falla la carga del perfil ofrece reintentar', async () => {
    usuarios['perfil'].mockReturnValue(throwError(() => ({ status: 0, mensaje: 'Sin conexión' })));
    component.cargarPerfil();
    fixture.detectChanges();
    expect(texto()).toContain('Sin conexión');
    expect(texto()).toContain('Reintentar');
  });
});
