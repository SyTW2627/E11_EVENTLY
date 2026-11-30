import { TestBed } from '@angular/core/testing';
import { CLAVE_TEMA, TemaService } from './tema';

describe('TemaService', () => {
  const raiz = () => document.documentElement;

  beforeEach(() => {
    localStorage.clear();
    raiz().removeAttribute('data-tema');
    document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
    for (const [media, color] of [['(prefers-color-scheme: light)', '#0b5d3b'], ['(prefers-color-scheme: dark)', '#0f1512']]) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.media = media;
      meta.content = color;
      document.head.appendChild(meta);
    }
  });

  const crear = () => TestBed.inject(TemaService);

  it('por defecto sigue al sistema y no fija data-tema', () => {
    const tema = crear();
    expect(tema.preferencia()).toBe('sistema');
    expect(raiz().hasAttribute('data-tema')).toBe(false);
  });

  it('al elegir oscuro fija data-tema, lo guarda y pone la barra del navegador en oscuro', () => {
    const tema = crear();
    tema.elegir('oscuro');
    expect(raiz().getAttribute('data-tema')).toBe('oscuro');
    expect(localStorage.getItem(CLAVE_TEMA)).toBe('oscuro');
    expect(tema.temaEfectivo()).toBe('oscuro');
    const colores = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content);
    expect(colores).toEqual(['#0f1512', '#0f1512']);
  });

  it('volver a «sistema» quita el atributo, borra la preferencia y restaura las barras por esquema', () => {
    const tema = crear();
    tema.elegir('claro');
    tema.elegir('sistema');
    expect(raiz().hasAttribute('data-tema')).toBe(false);
    expect(localStorage.getItem(CLAVE_TEMA)).toBeNull();
    const colores = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content);
    expect(colores).toEqual(['#0b5d3b', '#0f1512']);
  });

  it('recupera la preferencia guardada al arrancar e ignora valores no válidos', () => {
    localStorage.setItem(CLAVE_TEMA, 'claro');
    expect(crear().preferencia()).toBe('claro');
    expect(raiz().getAttribute('data-tema')).toBe('claro');

    TestBed.resetTestingModule();
    localStorage.setItem(CLAVE_TEMA, 'fucsia');
    expect(TestBed.inject(TemaService).preferencia()).toBe('sistema');
  });
});
