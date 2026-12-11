import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, filter, map, of, switchMap, tap } from 'rxjs';
import { GeocodificacionService } from '../../../core/services/geocodificacion';
import { ResultadoGeocodificacion, mensajeDeError } from '../../../core/models';
import { LatLng, latitudValida, longitudValida, redondear } from '../../../core/utils/geo.utils';
import { IconComponent } from '../icon/icon';
import { MapaComponent, MarcadorMapa } from '../mapa/mapa';

export const ESPERA_BUSQUEDA_MS = 700;
export const LONGITUD_MIN_BUSQUEDA = 3;

type EstadoBusqueda = 'inactivo' | 'buscando' | 'resultados' | 'vacio' | 'error';

// Ubicación del evento en el formulario: búsqueda de la dirección (Nominatim a través del backend),
// minimapa en el que se coloca el pin con un clic o arrastrándolo, y campos de latitud y longitud
// para quien use el teclado. Si la búsqueda falla, el pin se puede colocar igualmente a mano.
@Component({
  selector: 'app-selector-ubicacion',
  imports: [IconComponent, MapaComponent],
  templateUrl: './selector-ubicacion.html',
  styleUrl: './selector-ubicacion.scss',
})
export class SelectorUbicacionComponent {
  private geocodificacion = inject(GeocodificacionService);

  readonly valor = input<LatLng | null>(null);
  // Texto que se propone buscar (instalación y zona ya escritas en el formulario)
  readonly sugerencia = input('');
  // Deporte elegido: el pin usa su icono y su color
  readonly disciplina = input('');
  readonly valorCambio = output<LatLng | null>();

  readonly busqueda = signal('');
  readonly resultados = signal<ResultadoGeocodificacion[]>([]);
  readonly estado = signal<EstadoBusqueda>('inactivo');
  readonly mensajeError = signal('');
  readonly lugarElegido = signal('');

  // Campos manuales (texto, para no perder lo que se está escribiendo)
  readonly latTexto = signal('');
  readonly lngTexto = signal('');
  readonly errorManual = signal('');

  private consultas = new Subject<string>();
  // Última consulta lanzada (con debounce o al momento): el debounce no la repite
  private ultimaBuscada = '';

  readonly marcadores = computed<MarcadorMapa[]>(() => {
    const punto = this.valor();
    return punto ? [{ id: 'ubicacion', ...punto, disciplina: this.disciplina(), titulo: 'Ubicación del evento' }] : [];
  });

  readonly mensajeEstado = computed(() => {
    switch (this.estado()) {
      case 'buscando':
        return 'Buscando…';
      case 'resultados': {
        const n = this.resultados().length;
        return `${n === 1 ? '1 resultado' : `${n} resultados`}. Elige uno para colocar el pin.`;
      }
      case 'vacio':
        return 'No hemos encontrado ese lugar. Prueba con otra búsqueda o haz clic en el mapa.';
      case 'error':
        return this.mensajeError();
      default:
        return this.lugarElegido() ? `Pin colocado en ${this.lugarElegido()}.` : '';
    }
  });

  constructor() {
    // Los campos manuales siguen al valor (clic, arrastre o resultado elegido)
    effect(() => {
      const punto = this.valor();
      untracked(() => {
        this.latTexto.set(punto ? String(punto.lat) : '');
        this.lngTexto.set(punto ? String(punto.lng) : '');
        this.errorManual.set('');
      });
    });

    // Búsqueda con debounce; el backend limita además a 1 petición por segundo hacia Nominatim
    this.consultas
      .pipe(
        map((texto) => texto.trim()),
        debounceTime(ESPERA_BUSQUEDA_MS),
        tap((texto) => {
          if (texto.length < LONGITUD_MIN_BUSQUEDA) {
            this.ultimaBuscada = '';
            this.limpiarResultados();
          }
        }),
        filter((texto) => texto.length >= LONGITUD_MIN_BUSQUEDA && texto !== this.ultimaBuscada),
        switchMap((texto) => this.buscar$(texto)),
        takeUntilDestroyed(inject(DestroyRef))
      )
      .subscribe();
  }

  alEscribir(texto: string): void {
    this.busqueda.set(texto);
    this.consultas.next(texto);
  }

  // Enter en el buscador o botón «Buscar»: sin esperar al debounce y sin enviar el formulario
  buscarYa(evento?: Event): void {
    evento?.preventDefault();
    const texto = this.busqueda().trim();
    if (texto.length < LONGITUD_MIN_BUSQUEDA) {
      this.estado.set('error');
      this.mensajeError.set(`Escribe al menos ${LONGITUD_MIN_BUSQUEDA} caracteres para buscar.`);
      return;
    }
    this.buscar$(texto).subscribe();
  }

  usarSugerencia(): void {
    this.busqueda.set(this.sugerencia());
    this.buscarYa();
  }

  elegir(resultado: ResultadoGeocodificacion): void {
    this.lugarElegido.set(resultado.nombre.split(',').slice(0, 2).join(','));
    this.limpiarResultados();
    this.valorCambio.emit({ lat: redondear(resultado.lat), lng: redondear(resultado.lng) });
  }

  // Clic en el mapa o fin del arrastre del pin
  fijar(punto: LatLng): void {
    this.lugarElegido.set('el punto marcado en el mapa');
    this.limpiarResultados();
    this.valorCambio.emit(punto);
  }

  aplicarManual(): void {
    const latTexto = this.latTexto().trim().replace(',', '.');
    const lngTexto = this.lngTexto().trim().replace(',', '.');
    if (!latTexto && !lngTexto) {
      this.errorManual.set('');
      if (this.valor()) this.valorCambio.emit(null);
      return;
    }
    const lat = Number(latTexto);
    const lng = Number(lngTexto);
    if (!latTexto || !lngTexto || !latitudValida(lat) || !longitudValida(lng)) {
      this.errorManual.set('Indica la latitud (entre -90 y 90) y la longitud (entre -180 y 180).');
      return;
    }
    this.errorManual.set('');
    this.lugarElegido.set('las coordenadas indicadas');
    this.valorCambio.emit({ lat: redondear(lat), lng: redondear(lng) });
  }

  quitar(): void {
    this.lugarElegido.set('');
    this.valorCambio.emit(null);
  }

  private buscar$(texto: string) {
    this.ultimaBuscada = texto;
    this.estado.set('buscando');
    this.mensajeError.set('');
    return this.geocodificacion.buscar(texto).pipe(
      tap((resultados) => {
        this.resultados.set(resultados);
        this.estado.set(resultados.length ? 'resultados' : 'vacio');
      }),
      catchError((err) => {
        this.resultados.set([]);
        this.estado.set('error');
        // Los errores del backend (502/504) ya explican que se puede colocar el pin a mano
        const mensaje = mensajeDeError(err, 'No se pudo buscar la dirección.');
        this.mensajeError.set(/pin/.test(mensaje) ? mensaje : `${mensaje} Puedes colocar el pin haciendo clic en el mapa.`);
        return of([]);
      })
    );
  }

  private limpiarResultados(): void {
    this.resultados.set([]);
    this.estado.set('inactivo');
  }
}
