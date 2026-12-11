import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { vi } from 'vitest';
import { GeocodificacionService } from './geocodificacion';
import { EventosService } from './eventos';
import { ApiService } from './api';
import { eventoDePrueba } from '../../../testing/datos-prueba';

describe('GeocodificacionService', () => {
  it('llama a GET /api/geocode y cachea por consulta normalizada', async () => {
    const api = { get: vi.fn().mockReturnValue(of({ resultados: [{ nombre: 'Tacoronte', lat: 28.48, lng: -16.41 }] })) };
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
    const servicio = TestBed.inject(GeocodificacionService);

    const primera = await firstValueFrom(servicio.buscar('  Tacoronte  '));
    const segunda = await firstValueFrom(servicio.buscar('tacoronte'));
    expect(primera).toEqual(segunda);
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('geocode', { q: 'Tacoronte' });
  });
});

describe('EventosService.listarParaMapa', () => {
  const pagina = (n: number, totalPaginas: number, ids: string[]) => ({
    eventos: ids.map((id) => eventoDePrueba({ _id: id })),
    paginacion: { total: 120, pagina: n, limite: 50, totalPaginas },
  });

  it('pide páginas de 50 con los filtros, junta los resultados sin duplicados y respeta el máximo de páginas', async () => {
    const api = {
      get: vi.fn((_ruta: string, params: Record<string, string | number>) => {
        const n = Number(params['page']);
        return of(pagina(n, 5, n === 1 ? ['a', 'b'] : n === 2 ? ['b', 'c'] : ['d']));
      }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
    const servicio = TestBed.inject(EventosService);

    const { eventos, total } = await firstValueFrom(servicio.listarParaMapa({ disciplina: 'padel' }, 3));
    expect(api.get).toHaveBeenCalledTimes(3);
    expect(api.get).toHaveBeenCalledWith('events', { page: 1, limit: 50, disciplina: 'padel' });
    expect(eventos.map((e) => e._id)).toEqual(['a', 'b', 'c', 'd']);
    expect(total).toBe(120);
  });

  it('con una sola página no hace más peticiones', async () => {
    const api = { get: vi.fn().mockReturnValue(of(pagina(1, 1, ['a']))) };
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
    const { eventos } = await firstValueFrom(TestBed.inject(EventosService).listarParaMapa());
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(eventos).toHaveLength(1);
  });
});
