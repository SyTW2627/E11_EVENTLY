import { Injectable, inject } from '@angular/core';
import { Observable, map, of, tap } from 'rxjs';
import { ApiService } from './api';
import { RespuestaGeocodificacion, ResultadoGeocodificacion } from '../models';

// Búsqueda de direcciones con GET /api/geocode (el backend consulta Nominatim respetando su límite
// de 1 petición por segundo). Aquí se guarda además una caché por sesión para no repetir consultas.
@Injectable({ providedIn: 'root' })
export class GeocodificacionService {
  private api = inject(ApiService);
  private cache = new Map<string, ResultadoGeocodificacion[]>();

  buscar(texto: string): Observable<ResultadoGeocodificacion[]> {
    const consulta = texto.trim().replace(/\s+/g, ' ');
    const clave = consulta.toLowerCase();
    const guardado = this.cache.get(clave);
    if (guardado) return of(guardado);
    return this.api.get<RespuestaGeocodificacion>('geocode', { q: consulta }).pipe(
      map((res) => res.resultados ?? []),
      tap((resultados) => this.cache.set(clave, resultados))
    );
  }
}
