import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { vi } from 'vitest';
import { EventCardComponent } from './event-card';
import { Evento } from '../../core/models';
import { eventoDePrueba, inscritos } from '../../../testing/datos-prueba';

registerLocaleData(localeEs);

describe('EventCardComponent', () => {
  let fixture: ComponentFixture<EventCardComponent>;
  let component: EventCardComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventCardComponent],
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'es' }],
    }).compileComponents();
    fixture = TestBed.createComponent(EventCardComponent);
    component = fixture.componentInstance;
  });

  function pintar(evento: Evento, usuarioId: string | null = 'yo', cargando = false) {
    fixture.componentRef.setInput('evento', evento);
    fixture.componentRef.setInput('usuarioId', usuarioId);
    fixture.componentRef.setInput('cargandoAccion', cargando);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const boton = (el: HTMLElement) => el.querySelector('footer button') as HTMLButtonElement | null;

  it('muestra título, disciplina, lugar, nivel y ocupación', () => {
    const el = pintar(eventoDePrueba());
    expect(el.textContent).toContain('Pachanga de Jueves');
    expect(el.textContent).toContain('Fútbol');
    expect(el.textContent).toContain('Pabellón ULL · La Laguna');
    expect(el.textContent).toContain('Intermedio');
    expect(el.textContent).toContain('1/4 apuntados');
    expect(el.textContent).toContain('Quedan 3 plazas');
    expect(el.querySelector('a[href="/eventos/e1"]')).toBeTruthy();
  });

  it('calcula el porcentaje de ocupación y avisa de la última plaza', () => {
    const el = pintar(eventoDePrueba({ inscritos: inscritos(3) }));
    expect(component.porcentaje()).toBe(75);
    expect(el.textContent).toContain('¡Última plaza!');
  });

  it('un evento lleno se marca como completo y no deja apuntarse', () => {
    const el = pintar(eventoDePrueba({ inscritos: inscritos(4) }));
    expect(component.estado()).toBe('completo');
    expect(el.textContent).toContain('Sin plazas libres');
    expect(boton(el)).toBeNull();
    expect(el.textContent).toContain('Completo');
  });

  it('emite apuntarse al pulsar «Apuntarme»', () => {
    const el = pintar(eventoDePrueba());
    const espia = vi.fn();
    component.apuntarse.subscribe(espia);
    boton(el)!.click();
    expect(espia).toHaveBeenCalled();
  });

  it('si el usuario está inscrito muestra la insignia y «Darme de baja»', () => {
    const el = pintar(eventoDePrueba({ inscritos: inscritos(2, ['yo']) }));
    expect(el.textContent).toContain('Inscrito');
    const espia = vi.fn();
    component.darseDeBaja.subscribe(espia);
    expect(boton(el)!.textContent).toContain('Darme de baja');
    boton(el)!.click();
    expect(espia).toHaveBeenCalled();
  });

  it('el organizador no ve «Apuntarme» sino «Gestionar»', () => {
    const el = pintar(eventoDePrueba(), 'org');
    expect(el.textContent).toContain('Organizas');
    expect(boton(el)).toBeNull();
    expect(el.textContent).toContain('Gestionar');
  });

  it('deshabilita el botón mientras se procesa la acción', () => {
    const el = pintar(eventoDePrueba(), 'yo', true);
    expect(boton(el)!.disabled).toBe(true);
    expect(boton(el)!.textContent).toContain('Procesando');
  });

  it('un evento cancelado o finalizado no ofrece acciones', () => {
    let el = pintar(eventoDePrueba({ estado: 'cancelado' }));
    expect(el.textContent).toContain('Cancelado');
    expect(boton(el)).toBeNull();

    el = pintar(eventoDePrueba({ finalizado: true, inscritos: inscritos(2, ['yo']) }));
    expect(el.textContent).toContain('Finalizado');
    expect(boton(el)).toBeNull();
  });
});
