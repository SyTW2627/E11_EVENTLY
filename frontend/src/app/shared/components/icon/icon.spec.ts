import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { IconComponent } from './icon';
import { ICONOS, NOMBRES_ICONOS, NombreIcono } from '../../icons/iconos';
import { ICONO_DEPORTE, claseDeporte, iconoDeporte } from '../../icons/deportes';
import { DISCIPLINAS } from '../../../core/models';

@Component({
  imports: [IconComponent],
  template: `<app-icon [name]="nombre()" [size]="tamano()" [label]="etiqueta()" />`,
})
class Anfitrion {
  nombre = signal<NombreIcono>('calendario');
  tamano = signal(20);
  etiqueta = signal('');
}

describe('IconComponent', () => {
  const crear = async () => {
    const fixture = TestBed.createComponent(Anfitrion);
    await fixture.whenStable();
    return fixture;
  };

  it('pinta los trazos del registro con el tamaño pedido y es decorativo por defecto', async () => {
    const fixture = await crear();
    const svg: SVGElement = fixture.nativeElement.querySelector('svg');
    expect(svg.getAttribute('width')).toBe('20');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('role')).toBeNull();
    expect(svg.querySelectorAll('path')).toHaveLength(ICONOS.calendario.length);
    expect(svg.getAttribute('stroke')).toBe('currentColor');
  });

  it('con etiqueta se expone como imagen accesible', async () => {
    const fixture = await crear();
    fixture.componentInstance.etiqueta.set('Atención');
    fixture.componentInstance.nombre.set('aviso');
    await fixture.whenStable();
    const svg: SVGElement = fixture.nativeElement.querySelector('svg');
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Atención');
    expect(svg.getAttribute('aria-hidden')).toBeNull();
  });

  it('afina el trazo en tamaños grandes', async () => {
    const fixture = await crear();
    fixture.componentInstance.tamano.set(48);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('svg').getAttribute('stroke-width')).toBe('1.75');
  });

  it('todos los iconos del registro tienen trazos', () => {
    for (const nombre of NOMBRES_ICONOS) expect(ICONOS[nombre].length).toBeGreaterThan(0);
  });

  it('cada deporte del dominio tiene icono y clase de color propios', () => {
    for (const d of DISCIPLINAS) {
      expect(NOMBRES_ICONOS).toContain(ICONO_DEPORTE[d]);
      expect(claseDeporte(d)).toBe(`deporte--${d}`);
    }
    expect(iconoDeporte('curling')).toBe('deporte');
    expect(claseDeporte('curling')).toBe('deporte--generico');
  });
});
