import { TestBed } from '@angular/core/testing';
import { LOCALE_ID, signal } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { EventDetailComponent } from './event-detail';
import { EventosService } from '../../../core/services/eventos';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast';
import { Evento } from '../../../core/models';
import { eventoDePrueba } from '../../../../testing/datos-prueba';

registerLocaleData(localeEs);

describe('EventDetailComponent: ubicación en el mapa', () => {
  async function crear(evento: Evento) {
    await TestBed.configureTestingModule({
      imports: [EventDetailComponent],
      providers: [
        provideRouter([]),
        { provide: LOCALE_ID, useValue: 'es' },
        { provide: EventosService, useValue: { obtener: vi.fn().mockReturnValue(of({ evento })) } },
        { provide: AuthService, useValue: { usuario: signal(null), estaAutenticado: signal(false), haySesionVigente: vi.fn() } },
        { provide: ToastService, useValue: { exito: vi.fn(), error: vi.fn() } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(EventDetailComponent);
    fixture.componentRef.setInput('id', 'e1');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('con coordenadas muestra el mapa con la dirección como texto alternativo y «Cómo llegar»', async () => {
    const raiz = await crear(
      eventoDePrueba({ ubicacion: { instalacion: 'Pabellón Juan Ríos Tejera', zona: 'La Laguna', coordenadas: { type: 'Point', coordinates: [-16.3306, 28.4927] } } })
    );
    const mapa = raiz.querySelector('app-mapa .mapa')!;
    expect(mapa.getAttribute('aria-label')).toBe('Mapa de la ubicación: Pabellón Juan Ríos Tejera, La Laguna');
    expect(raiz.querySelectorAll('.leaflet-marker-icon')).toHaveLength(1);

    const llegar = Array.from(raiz.querySelectorAll<HTMLAnchorElement>('a')).find((a) => a.textContent?.includes('Cómo llegar'))!;
    expect(llegar.href).toBe('https://www.google.com/maps/dir/?api=1&destination=28.4927,-16.3306');
    expect(llegar.target).toBe('_blank');
    expect(llegar.rel).toContain('noopener');
    const osm = Array.from(raiz.querySelectorAll<HTMLAnchorElement>('a')).find((a) => a.textContent?.includes('OpenStreetMap'))!;
    expect(osm.href).toContain('openstreetmap.org');
    expect(osm.rel).toContain('noopener');
  });

  it('un evento antiguo sin coordenadas muestra solo la dirección, sin mapa ni enlaces', async () => {
    const raiz = await crear(eventoDePrueba());
    expect(raiz.querySelector('app-mapa')).toBeNull();
    expect(raiz.textContent).not.toContain('Cómo llegar');
    expect(raiz.textContent).toContain('Pabellón ULL');
  });
});
