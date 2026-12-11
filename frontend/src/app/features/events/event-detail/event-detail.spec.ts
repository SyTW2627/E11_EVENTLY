import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID, signal } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { EventDetailComponent } from './event-detail';
import { EventosService } from '../../../core/services/eventos';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast';
import { ChatService } from '../../../core/services/chat';
import { Evento } from '../../../core/models';
import { eventoDePrueba, inscritos } from '../../../../testing/datos-prueba';

registerLocaleData(localeEs);

describe('EventDetailComponent', () => {
  let fixture: ComponentFixture<EventDetailComponent>;
  let component: EventDetailComponent;
  let eventos: Record<string, ReturnType<typeof vi.fn>>;
  let toast: Record<string, ReturnType<typeof vi.fn>>;
  const usuario = signal<{ _id: string; nombre: string } | null>({ _id: 'yo', nombre: 'Yo' });
  const autenticado = signal(true);
  const haySesionVigente = vi.fn();
  let router: Router;

  async function crear(evento: Evento | null, error?: unknown) {
    eventos['obtener'].mockReturnValue(error ? throwError(() => error) : of({ evento }));
    await TestBed.configureTestingModule({
      imports: [EventDetailComponent],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'es' },
        { provide: EventosService, useValue: eventos },
        { provide: AuthService, useValue: { usuario, estaAutenticado: autenticado, haySesionVigente } },
        { provide: ToastService, useValue: toast },
        // El chat tiene sus propios tests; aquí no debe hacer peticiones ni abrir sockets
        {
          provide: ChatService,
          useValue: {
            listar: vi.fn().mockReturnValue(of({ mensajes: [], hayMas: false, cursor: null, soloLectura: false, motivoSoloLectura: null, rol: 'inscrito' })),
            conectar: vi.fn().mockReturnValue({ cerrar: vi.fn() }),
          },
        },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(EventDetailComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('id', 'e1');
    fixture.detectChanges();
  }

  beforeEach(() => {
    eventos = { obtener: vi.fn(), inscribirse: vi.fn(), darseDeBaja: vi.fn(), cancelar: vi.fn() };
    toast = { exito: vi.fn(), error: vi.fn(), info: vi.fn() };
    usuario.set({ _id: 'yo', nombre: 'Yo' });
    autenticado.set(true);
    haySesionVigente.mockReturnValue(true);
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const botonCon = (t: string) =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button, a')].find((b) => b.textContent?.includes(t)) as HTMLElement | undefined;

  it('muestra el detalle completo: organizador, plazas y participantes', async () => {
    await crear(eventoDePrueba());
    expect(texto()).toContain('Pachanga de Jueves');
    expect(texto()).toContain('Organiza Organizador');
    expect(texto()).toContain('Quedan 3 plazas libres');
    expect(texto()).toContain('Abierto');
    expect(texto()).toContain('Traed agua');
  });

  it('un evento inexistente muestra un mensaje y un enlace al tablón', async () => {
    await crear(null, { status: 404, mensaje: 'El evento no existe' });
    expect(texto()).toContain('Este evento no existe');
  });

  it('inscribirse actualiza el evento y avisa', async () => {
    await crear(eventoDePrueba());
    eventos['inscribirse'].mockReturnValue(of({ mensaje: 'Inscripción realizada correctamente', evento: eventoDePrueba({ inscritos: inscritos(1, ['yo']) }) }));

    botonCon('Apuntarme')!.click();
    fixture.detectChanges();

    expect(component.inscrito()).toBe(true);
    expect(toast['exito']).toHaveBeenCalled();
    expect(botonCon('Darme de baja')).toBeTruthy();
  });

  it('un evento completo no ofrece inscribirse', async () => {
    await crear(eventoDePrueba({ inscritos: inscritos(4) }));
    expect(component.estado()).toBe('completo');
    expect(botonCon('Apuntarme')).toBeUndefined();
    expect(texto()).toContain('El evento está completo');
  });

  it('sin sesión invita a iniciar sesión', async () => {
    usuario.set(null);
    autenticado.set(false);
    await crear(eventoDePrueba());
    expect(botonCon('Inicia sesión para apuntarte')).toBeTruthy();
  });

  it('el organizador puede editar y cancelar tras confirmar', async () => {
    usuario.set({ _id: 'org', nombre: 'Organizador' });
    await crear(eventoDePrueba());
    expect(botonCon('Editar evento')?.getAttribute('href')).toBe('/eventos/e1/editar');
    expect(botonCon('Apuntarme')).toBeUndefined();

    botonCon('Cancelar evento')!.click();
    fixture.detectChanges();
    expect(component.confirmandoCancelacion()).toBe(true);

    eventos['cancelar'].mockReturnValue(of({ evento: eventoDePrueba({ estado: 'cancelado' }) }));
    component.cancelarEvento();
    fixture.detectChanges();

    expect(eventos['cancelar']).toHaveBeenCalledWith('e1');
    expect(component.estado()).toBe('cancelado');
    expect(texto()).toContain('El organizador ha cancelado este evento');
    expect(botonCon('Editar evento')).toBeUndefined();
  });

  it('si la baja falla avisa del error y recarga el evento', async () => {
    await crear(eventoDePrueba({ inscritos: inscritos(1, ['yo']) }));
    eventos['darseDeBaja'].mockReturnValue(throwError(() => ({ status: 409, mensaje: 'No puedes darte de baja' })));
    component.darseDeBaja();
    expect(toast['error']).toHaveBeenCalledWith('No puedes darte de baja');
    expect(eventos['obtener']).toHaveBeenCalledTimes(2);
  });
});
