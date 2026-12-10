import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map, of, switchMap } from 'rxjs';
import { ApiService } from './api';
import { DatosEvento, Evento, FiltrosEventos, RespuestaEvento, RespuestaEventos } from '../models';

// Acceso a /api/events: tablón, detalle, publicación, edición, cancelación e inscripciones.
@Injectable({ providedIn: 'root' })
export class EventosService {
  private api = inject(ApiService);

  listar(filtros: FiltrosEventos = {}, pagina = 1, limite = 12): Observable<RespuestaEventos> {
    const params: Record<string, string | number> = { page: pagina, limit: limite };
    for (const [clave, valor] of Object.entries(filtros)) {
      if (typeof valor === 'string' && valor.trim() !== '') params[clave] = valor.trim();
    }
    return this.api.get<RespuestaEventos>('events', params);
  }

  // Para el mapa del tablón: mismos filtros que la lista, pero con páginas grandes (el backend admite
  // hasta 50 por página) y como mucho maxPaginas páginas, para no pedir el tablón entero de golpe.
  listarParaMapa(filtros: FiltrosEventos = {}, maxPaginas = 4): Observable<{ eventos: Evento[]; total: number }> {
    const POR_PAGINA = 50;
    return this.listar(filtros, 1, POR_PAGINA).pipe(
      switchMap((primera) => {
        const ultima = Math.min(primera.paginacion?.totalPaginas ?? 1, maxPaginas);
        const resto = Array.from({ length: Math.max(0, ultima - 1) }, (_, i) => this.listar(filtros, i + 2, POR_PAGINA));
        const total = primera.paginacion?.total ?? primera.eventos.length;
        if (resto.length === 0) return of({ eventos: primera.eventos, total });
        return forkJoin(resto).pipe(
          map((paginas) => {
            const vistos = new Set<string>();
            const eventos = [primera, ...paginas].flatMap((p) => p.eventos).filter((e) => !vistos.has(e._id) && !!vistos.add(e._id));
            return { eventos, total };
          })
        );
      })
    );
  }

  obtener(id: string): Observable<RespuestaEvento> {
    return this.api.get<RespuestaEvento>(`events/${id}`);
  }

  crear(datos: DatosEvento): Observable<RespuestaEvento> {
    return this.api.post<RespuestaEvento>('events', datos);
  }

  editar(id: string, cambios: Partial<DatosEvento>): Observable<RespuestaEvento> {
    return this.api.put<RespuestaEvento>(`events/${id}`, cambios);
  }

  // El backend no borra el evento: lo marca como cancelado.
  cancelar(id: string): Observable<RespuestaEvento> {
    return this.api.delete<RespuestaEvento>(`events/${id}`);
  }

  inscribirse(id: string): Observable<RespuestaEvento> {
    return this.api.post<RespuestaEvento>(`events/${id}/inscripcion`, {});
  }

  darseDeBaja(id: string): Observable<RespuestaEvento> {
    return this.api.delete<RespuestaEvento>(`events/${id}/inscripcion`);
  }
}
