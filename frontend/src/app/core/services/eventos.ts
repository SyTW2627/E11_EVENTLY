import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api';
import { DatosEvento, FiltrosEventos, RespuestaEvento, RespuestaEventos } from '../models';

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
