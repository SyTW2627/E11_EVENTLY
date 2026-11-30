import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';

export type PreferenciaTema = 'sistema' | 'claro' | 'oscuro';

export const CLAVE_TEMA = 'evently_tema';
const COLOR_BARRA: Record<'claro' | 'oscuro', string> = { claro: '#0b5d3b', oscuro: '#0f1512' };

// Tema de la interfaz elegido en el perfil. Se guarda en este dispositivo (localStorage) y se aplica
// con el atributo data-tema de <html>; con «sistema» se quita el atributo y manda prefers-color-scheme.
// index.html aplica la preferencia guardada antes de que arranque Angular para evitar el parpadeo.
@Injectable({ providedIn: 'root' })
export class TemaService {
  private documento = inject(DOCUMENT);
  private readonly sistemaOscuro = signal(this.consultarSistema());

  readonly preferencia = signal<PreferenciaTema>(this.leer());

  // Tema que se está viendo de verdad (resuelve «sistema»)
  readonly temaEfectivo = computed<'claro' | 'oscuro'>(() => {
    const p = this.preferencia();
    if (p !== 'sistema') return p;
    return this.sistemaOscuro() ? 'oscuro' : 'claro';
  });

  constructor() {
    this.aplicar(this.preferencia());
    const consulta = this.documento.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
    consulta?.addEventListener?.('change', (e) => this.sistemaOscuro.set(e.matches));
  }

  elegir(preferencia: PreferenciaTema): void {
    this.preferencia.set(preferencia);
    try {
      if (preferencia === 'sistema') localStorage.removeItem(CLAVE_TEMA);
      else localStorage.setItem(CLAVE_TEMA, preferencia);
    } catch {
      // Sin almacenamiento (modo privado): el tema se aplica solo en esta visita
    }
    this.aplicar(preferencia);
  }

  private aplicar(preferencia: PreferenciaTema): void {
    const raiz = this.documento.documentElement;
    if (preferencia === 'sistema') raiz.removeAttribute('data-tema');
    else raiz.setAttribute('data-tema', preferencia);

    // La barra del navegador móvil sigue al tema elegido; con «sistema» vuelve a sus valores por esquema
    this.documento.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      const esquema = meta.media.includes('dark') ? 'oscuro' : 'claro';
      meta.content = COLOR_BARRA[preferencia === 'sistema' ? esquema : preferencia];
    });
  }

  private leer(): PreferenciaTema {
    try {
      const valor = localStorage.getItem(CLAVE_TEMA);
      return valor === 'claro' || valor === 'oscuro' ? valor : 'sistema';
    } catch {
      return 'sistema';
    }
  }

  private consultarSistema(): boolean {
    return !!this.documento.defaultView?.matchMedia?.('(prefers-color-scheme: dark)').matches;
  }
}
