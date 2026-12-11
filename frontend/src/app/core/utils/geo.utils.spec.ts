import { eventoDePrueba } from '../../../testing/datos-prueba';
import {
  CENTRO_TENERIFE,
  enlaceComoLlegar,
  enlaceOpenStreetMap,
  latLngDe,
  latitudValida,
  longitudValida,
  puntoDesde,
  redondear,
} from './geo.utils';

describe('geo.utils', () => {
  it('latLngDe convierte el punto GeoJSON [lng, lat] a { lat, lng }', () => {
    const evento = eventoDePrueba({
      ubicacion: { instalacion: 'Pabellón', zona: 'La Laguna', coordenadas: { type: 'Point', coordinates: [-16.3306, 28.4927] } },
    });
    expect(latLngDe(evento)).toEqual({ lat: 28.4927, lng: -16.3306 });
  });

  it('latLngDe devuelve null para eventos sin coordenadas o con coordenadas fuera de rango', () => {
    expect(latLngDe(eventoDePrueba())).toBeNull();
    expect(latLngDe(null)).toBeNull();
    const malo = eventoDePrueba({
      ubicacion: { instalacion: 'X', zona: 'Y', coordenadas: { type: 'Point', coordinates: [-16.3, 120] } },
    });
    expect(latLngDe(malo)).toBeNull();
  });

  it('valida los rangos de latitud y longitud', () => {
    expect(latitudValida(90)).toBe(true);
    expect(latitudValida(-90.1)).toBe(false);
    expect(latitudValida(Number.NaN)).toBe(false);
    expect(longitudValida(-180)).toBe(true);
    expect(longitudValida(180.5)).toBe(false);
    expect(longitudValida('28' as unknown)).toBe(false);
  });

  it('puntoDesde pone la longitud primero y redondear deja 6 decimales', () => {
    expect(puntoDesde(28.5, -16.2)).toEqual({ type: 'Point', coordinates: [-16.2, 28.5] });
    expect(redondear(28.123456789)).toBe(28.123457);
  });

  it('los enlaces externos llevan las coordenadas', () => {
    expect(enlaceComoLlegar({ lat: 28.49, lng: -16.33 })).toBe('https://www.google.com/maps/dir/?api=1&destination=28.49,-16.33');
    expect(enlaceOpenStreetMap({ lat: 28.49, lng: -16.33 })).toContain('mlat=28.49&mlon=-16.33');
  });

  it('el centro por defecto está en Tenerife', () => {
    expect(CENTRO_TENERIFE.lat).toBeGreaterThan(27.9);
    expect(CENTRO_TENERIFE.lat).toBeLessThan(28.6);
    expect(CENTRO_TENERIFE.lng).toBeGreaterThan(-17);
    expect(CENTRO_TENERIFE.lng).toBeLessThan(-16);
  });
});
