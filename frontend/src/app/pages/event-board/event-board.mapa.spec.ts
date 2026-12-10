import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { EventBoardComponent } from './event-board';
import { EventosService } from '../../core/services/eventos';
import { AuthService } from '../../core/services/auth';
import { ToastService } from '../../core/services/toast';
import { Evento } from '../../core/models';
import { By } from '@angular/platform-browser';
import { MapaComponent } from '../../shared/components/mapa/mapa';
import { eventoDePrueba } from '../../../testing/datos-prueba';

const conCoordenadas = (id: string, lat: number, lng: number): Evento =>
  eventoDePrueba({ _id: id, titulo: `Evento ${id}`, ubicacion: { instalacion: 'Pabellón', zona: 'La Laguna', coordenadas: { type: 'Point', coordinates: [lng, lat] } } });

describe('EventBoardComponent: vista de mapa', () => {
  let fixture: ComponentFixture<EventBoardComponent>;
  let eventos: Record<string, ReturnType<typeof vi.fn>>;
  let router: Router;
  let queryParams: Record<string, string>;

  async function crear() {
    await TestBed.configureTestingModule({
      imports: [EventBoardComponent],
      providers: [
        provideRouter([]),
        { provide: EventosService, useValue: eventos },
        { provide: AuthService, useValue: { usuario: signal(null), estaAutenticado: signal(false), haySesionVigente: vi.fn() } },
        { provide: ToastService, useValue: { exito: vi.fn(), error: vi.fn(), info: vi.fn() } },
        { provide: ActivatedRoute, useValue: { snapshot: { get queryParamMap() { return convertToParamMap(queryParams); } } } },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(EventBoardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const raiz = () => fixture.nativeElement as HTMLElement;
  const boton = (texto: string) => Array.from(raiz().querySelectorAll<HTMLButtonElement>('.conmutador-vista button')).find((b) => b.textContent?.includes(texto))!;

  beforeEach(() => {
    queryParams = {};
    const lista = [conCoordenadas('a', 28.49, -16.33), conCoordenadas('b', 28.46, -16.27), eventoDePrueba({ _id: 'c', titulo: 'Evento sin mapa' })];
    eventos = {
      listar: vi.fn().mockReturnValue(of({ eventos: lista, paginacion: { total: 3, pagina: 1, limite: 12, totalPaginas: 1 } })),
      listarParaMapa: vi.fn().mockReturnValue(of({ eventos: lista, total: 3 })),
      obtener: vi.fn(),
    };
  });

  it('por defecto muestra la lista y no pide los datos del mapa', async () => {
    await crear();
    expect(boton('Lista').getAttribute('aria-pressed')).toBe('true');
    expect(boton('Mapa').getAttribute('aria-pressed')).toBe('false');
    expect(raiz().querySelector('app-mapa')).toBeNull();
    expect(eventos['listarParaMapa']).not.toHaveBeenCalled();
  });

  it('al elegir Mapa carga los eventos con los mismos filtros, guarda la vista en la URL y pinta un marcador por evento con ubicación', async () => {
    queryParams = { disciplina: 'futbol' };
    await crear();
    boton('Mapa').click();
    fixture.detectChanges();
    expect(eventos['listarParaMapa']).toHaveBeenCalledWith(expect.objectContaining({ disciplina: 'futbol' }));
    expect(router.navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { vista: 'mapa' }, queryParamsHandling: 'merge' }));
    expect(raiz().querySelector('app-mapa .mapa')?.getAttribute('aria-label')).toBe('Mapa con 2 eventos');
    const mapa = fixture.debugElement.query(By.directive(MapaComponent)).componentInstance as MapaComponent;
    expect(mapa.marcadores().map((m) => m.id)).toEqual(['a', 'b']);
    expect(mapa.agrupar()).toBe(true);
    expect(raiz().textContent).toContain('2 de 3 eventos aparecen en el mapa');
    // El evento sin coordenadas sigue accesible como enlace
    const enlace = raiz().querySelector<HTMLAnchorElement>('.mapa-tablon__sin-ubicacion a')!;
    expect(enlace.textContent).toBe('Evento sin mapa');
  });

  it('?vista=mapa en la URL abre directamente el mapa', async () => {
    queryParams = { vista: 'mapa' };
    await crear();
    expect(eventos['listarParaMapa']).toHaveBeenCalledTimes(1);
    expect(raiz().querySelector('app-mapa')).not.toBeNull();
  });

  it('si falla la carga del mapa muestra el error y permite reintentar', async () => {
    eventos['listarParaMapa'].mockReturnValueOnce(throwError(() => ({ status: 0, mensaje: 'Sin conexión' })));
    queryParams = { vista: 'mapa' };
    await crear();
    expect(raiz().querySelector('[role="alert"]')?.textContent).toContain('Sin conexión');
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.includes('Reintentar'))!.click();
    fixture.detectChanges();
    expect(eventos['listarParaMapa']).toHaveBeenCalledTimes(2);
    expect(raiz().querySelector('app-mapa')).not.toBeNull();
  });

  it('al aplicar filtros en la vista de mapa se recarga el mapa', async () => {
    queryParams = { vista: 'mapa' };
    await crear();
    fixture.componentInstance.filtros.zona = 'Santa Cruz';
    fixture.componentInstance.aplicarFiltros();
    expect(eventos['listarParaMapa']).toHaveBeenLastCalledWith(expect.objectContaining({ zona: 'Santa Cruz' }));
  });
});
