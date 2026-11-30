import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { EventPublishComponent, calcularFin, combinarFechaHora, terminaAlDiaSiguiente } from './event-publish';
import { EventosService } from '../../../core/services/eventos';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast';
import { eventoDePrueba, inscritos } from '../../../../testing/datos-prueba';

const manana = () => {
  const d = new Date(Date.now() + 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

describe('EventPublishComponent', () => {
  let fixture: ComponentFixture<EventPublishComponent>;
  let component: EventPublishComponent;
  let eventos: Record<string, ReturnType<typeof vi.fn>>;
  let toast: Record<string, ReturnType<typeof vi.fn>>;
  let router: Router;
  const usuario = signal({ _id: 'org', nombre: 'Organizador' });

  async function crear(id?: string) {
    await TestBed.configureTestingModule({
      imports: [EventPublishComponent],
      providers: [
        provideRouter([]),
        { provide: EventosService, useValue: eventos },
        { provide: AuthService, useValue: { usuario } },
        { provide: ToastService, useValue: toast },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(EventPublishComponent);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  const rellenar = () =>
    component.publishForm.setValue({
      titulo: 'Pachanga de fútbol 7',
      descripcion: '',
      disciplina: 'futbol',
      nivel: 'todos',
      instalacion: 'Campo de La Manzanilla',
      zona: 'La Laguna',
      fecha: manana(),
      horaInicio: '18:00',
      horaFin: '19:30',
      aforoMin: 10,
      aforoMax: 14,
    });

  beforeEach(() => {
    eventos = { crear: vi.fn(), editar: vi.fn(), obtener: vi.fn() };
    toast = { exito: vi.fn(), error: vi.fn() };
    usuario.set({ _id: 'org', nombre: 'Organizador' });
  });

  it('el formulario vacío no es válido y no se envía', async () => {
    await crear();
    component.onSubmit();
    expect(component.publishForm.valid).toBe(false);
    expect(eventos['crear']).not.toHaveBeenCalled();
    expect(component.publishForm.controls.titulo.touched).toBe(true);
  });

  it('valida que el fin sea posterior al inicio y el aforo máximo ≥ mínimo', async () => {
    await crear();
    rellenar();
    component.publishForm.patchValue({ horaFin: '17:00', aforoMax: 5 });
    expect(component.publishForm.hasError('finAntesDeInicio')).toBe(true);
    expect(component.publishForm.hasError('aforoIncoherente')).toBe(true);
  });

  it('acepta eventos que terminan pasada la medianoche (hasta 6 horas)', async () => {
    expect(calcularFin('2030-05-10', '22:30', '00:30')?.toISOString()).toBe(new Date('2030-05-11T00:30:00').toISOString());
    expect(terminaAlDiaSiguiente('2030-05-10', '22:30', '00:30')).toBe(true);
    expect(terminaAlDiaSiguiente('2030-05-10', '18:00', '19:30')).toBe(false);

    await crear();
    rellenar();
    component.publishForm.patchValue({ horaInicio: '23:00', horaFin: '00:30' });
    expect(component.publishForm.hasError('finAntesDeInicio')).toBe(false);
    expect(component.finAlDiaSiguiente()).toBe(true);
  });

  it('no permite fechas pasadas', async () => {
    await crear();
    rellenar();
    component.publishForm.patchValue({ fecha: '2020-01-01' });
    component.onSubmit();
    expect(component.publishForm.hasError('fechaPasada')).toBe(true);
    expect(eventos['crear']).not.toHaveBeenCalled();
  });

  it('publica el evento con el contrato de la API y abre su ficha', async () => {
    await crear();
    rellenar();
    eventos['crear'].mockReturnValue(of({ evento: eventoDePrueba({ _id: 'nuevo' }) }));

    component.onSubmit();

    expect(eventos['crear']).toHaveBeenCalledWith({
      titulo: 'Pachanga de fútbol 7',
      descripcion: '',
      disciplina: 'futbol',
      nivel: 'todos',
      ubicacion: { instalacion: 'Campo de La Manzanilla', zona: 'La Laguna' },
      fechaInicio: combinarFechaHora(manana(), '18:00')!.toISOString(),
      fechaFin: combinarFechaHora(manana(), '19:30')!.toISOString(),
      aforoMin: 10,
      aforoMax: 14,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/eventos', 'nuevo']);
    expect(toast['exito']).toHaveBeenCalled();
  });

  it('muestra el error del backend y marca el campo afectado', async () => {
    await crear();
    rellenar();
    eventos['crear'].mockReturnValue(
      throwError(() => ({ status: 400, mensaje: 'Los datos enviados no son válidos', detalles: { 'ubicacion.zona': 'La zona no puede superar los 60 caracteres' } }))
    );
    component.onSubmit();
    expect(component.errorEnvio()).toBe('Los datos enviados no son válidos');
    expect(component.publishForm.controls.zona.getError('servidor')).toBe('La zona no puede superar los 60 caracteres');
    expect(component.enviando()).toBe(false);
  });

  it('en modo edición carga el evento, impide bajar el aforo por debajo de los inscritos y guarda', async () => {
    eventos['obtener'].mockReturnValue(of({ evento: eventoDePrueba({ inscritos: inscritos(4), aforoMax: 6 }) }));
    await crear('e1');

    expect(component.modoEdicion()).toBe(true);
    expect(component.publishForm.controls.titulo.value).toBe('Pachanga de Jueves');

    component.publishForm.patchValue({ aforoMax: 3 });
    expect(component.publishForm.controls.aforoMax.hasError('min')).toBe(true);

    component.publishForm.patchValue({ aforoMax: 8, titulo: 'Pachanga editada' });
    eventos['editar'].mockReturnValue(of({ evento: eventoDePrueba() }));
    component.onSubmit();
    expect(eventos['editar']).toHaveBeenCalledWith('e1', expect.objectContaining({ titulo: 'Pachanga editada', aforoMax: 8 }));
  });

  it('en modo edición, quien no organiza el evento ve un aviso en lugar del formulario', async () => {
    usuario.set({ _id: 'otro', nombre: 'Otro' });
    eventos['obtener'].mockReturnValue(of({ evento: eventoDePrueba() }));
    await crear('e1');
    expect(component.errorCarga()).toBe('Solo el organizador puede editar este evento.');
    expect(fixture.nativeElement.querySelector('form')).toBeNull();
  });
});
