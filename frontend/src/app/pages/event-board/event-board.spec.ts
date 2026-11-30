import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { EventBoardComponent } from './event-board';
import { EventosService } from '../../core/services/eventos';
import { AuthService } from '../../core/services/auth';
import { ToastService } from '../../core/services/toast';
import { RespuestaEventos } from '../../core/models';
import { eventoDePrueba, inscritos } from '../../../testing/datos-prueba';

describe('EventBoardComponent', () => {
  let fixture: ComponentFixture<EventBoardComponent>;
  let component: EventBoardComponent;
  let eventos: Record<string, ReturnType<typeof vi.fn>>;
  let auth: { usuario: ReturnType<typeof signal>; estaAutenticado: ReturnType<typeof signal>; haySesionVigente: ReturnType<typeof vi.fn> };
  let toast: Record<string, ReturnType<typeof vi.fn>>;
  let router: Router;
  let queryParams: Record<string, string>;

  const respuesta = (lista = [eventoDePrueba(), eventoDePrueba({ _id: 'e2', titulo: 'Torneo Pádel', disciplina: 'padel' })], pagina = 1, totalPaginas = 1): RespuestaEventos => ({
    eventos: lista,
    paginacion: { total: lista.length * totalPaginas, pagina, limite: 12, totalPaginas },
  });

  async function crear() {
    await TestBed.configureTestingModule({
      imports: [EventBoardComponent],
      providers: [
        provideRouter([]),
        { provide: EventosService, useValue: eventos },
        { provide: AuthService, useValue: auth },
        { provide: ToastService, useValue: toast },
        { provide: ActivatedRoute, useValue: { snapshot: { get queryParamMap() { return convertToParamMap(queryParams); } } } },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(EventBoardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    queryParams = {};
    eventos = {
      listar: vi.fn().mockReturnValue(of(respuesta())),
      inscribirse: vi.fn(),
      darseDeBaja: vi.fn(),
      obtener: vi.fn().mockReturnValue(of({ evento: eventoDePrueba() })),
    };
    auth = { usuario: signal({ _id: 'yo', nombre: 'Yo' }), estaAutenticado: signal(true), haySesionVigente: vi.fn().mockReturnValue(true) };
    toast = { exito: vi.fn(), error: vi.fn(), info: vi.fn() };
  });

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('carga y pinta los eventos de la API con el total', async () => {
    await crear();
    expect(eventos['listar']).toHaveBeenCalledWith(expect.any(Object), 1, 12);
    expect(fixture.nativeElement.querySelectorAll('app-event-card').length).toBe(2);
    expect(texto()).toContain('2 eventos encontrados');
  });

  it('lee los filtros de la URL al entrar', async () => {
    queryParams = { disciplina: 'padel', q: 'torneo' };
    await crear();
    expect(eventos['listar']).toHaveBeenCalledWith(expect.objectContaining({ disciplina: 'padel', q: 'torneo' }), 1, 12);
  });

  it('aplica los filtros, los guarda en la URL y vuelve a pedir la primera página', async () => {
    await crear();
    component.filtros = { ...component.filtros, zona: 'La Laguna', nivel: 'avanzado' };
    component.aplicarFiltros();
    expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({
      queryParams: expect.objectContaining({ zona: 'La Laguna', nivel: 'avanzado', q: null }),
    }));
    expect(eventos['listar']).toHaveBeenLastCalledWith(expect.objectContaining({ zona: 'La Laguna', nivel: 'avanzado' }), 1, 12);
  });

  it('muestra un estado vacío con acción para quitar filtros', async () => {
    eventos['listar'].mockReturnValue(of(respuesta([])));
    queryParams = { zona: 'Nada' };
    await crear();
    expect(texto()).toContain('Ningún evento coincide con tu búsqueda');
    expect(texto()).toContain('Quitar filtros');
  });

  it('muestra el error y permite reintentar', async () => {
    eventos['listar'].mockReturnValue(throwError(() => ({ status: 0, mensaje: 'No se puede conectar con el servidor.' })));
    await crear();
    expect(texto()).toContain('No se puede conectar con el servidor.');

    eventos['listar'].mockReturnValue(of(respuesta()));
    (fixture.nativeElement.querySelector('[role="alert"] button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.errorMensaje()).toBe('');
    expect(component.eventos().length).toBe(2);
  });

  it('carga más eventos sin duplicar los que ya tiene', async () => {
    eventos['listar'].mockReturnValue(of(respuesta(undefined, 1, 2)));
    await crear();
    expect(component.hayMas()).toBe(true);

    eventos['listar'].mockReturnValue(of(respuesta([eventoDePrueba(), eventoDePrueba({ _id: 'e3' })], 2, 2)));
    component.cargarMas();
    expect(eventos['listar']).toHaveBeenLastCalledWith(expect.any(Object), 2, 12);
    expect(component.eventos().map((e) => e._id)).toEqual(['e1', 'e2', 'e3']);
    expect(component.hayMas()).toBe(false);
  });

  it('inscribirse actualiza el evento con la respuesta y avisa', async () => {
    await crear();
    const actualizado = eventoDePrueba({ inscritos: inscritos(1, ['yo']) });
    eventos['inscribirse'].mockReturnValue(of({ mensaje: 'Inscripción realizada correctamente', evento: actualizado }));

    component.inscribirse('e1');

    expect(component.eventos()[0].inscritos).toHaveLength(2);
    expect(toast['exito']).toHaveBeenCalledWith('Inscripción realizada correctamente');
    expect(component.procesandoEventoId()).toBeNull();
  });

  it('si la inscripción falla (por ejemplo, evento completo) avisa y refresca el evento', async () => {
    await crear();
    eventos['inscribirse'].mockReturnValue(throwError(() => ({ status: 409, mensaje: 'El evento está completo: no quedan plazas libres' })));

    component.inscribirse('e1');

    expect(toast['error']).toHaveBeenCalledWith('El evento está completo: no quedan plazas libres');
    expect(eventos['obtener']).toHaveBeenCalledWith('e1');
  });

  it('sin sesión, apuntarse lleva al login y vuelve al evento después', async () => {
    auth.haySesionVigente.mockReturnValue(false);
    await crear();
    component.inscribirse('e1');
    expect(eventos['inscribirse']).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { redirect: '/eventos/e1' } });
  });

  it('darse de baja actualiza el evento', async () => {
    await crear();
    eventos['darseDeBaja'].mockReturnValue(of({ mensaje: 'Baja realizada correctamente', evento: eventoDePrueba({ titulo: 'Actualizado' }) }));
    component.darseDeBaja('e1');
    expect(component.eventos()[0].titulo).toBe('Actualizado');
    expect(toast['exito']).toHaveBeenCalledWith('Baja realizada correctamente');
  });
});
