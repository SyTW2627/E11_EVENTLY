import { Injectable, signal } from '@angular/core';

export type TipoToast = 'exito' | 'error' | 'info';

export interface Toast {
  id: number;
  tipo: TipoToast;
  texto: string;
}

// Avisos breves no bloqueantes. Los muestra el componente <app-toasts> del layout.
@Injectable({ providedIn: 'root' })
export class ToastService {
  private siguienteId = 1;
  readonly toasts = signal<Toast[]>([]);

  exito(texto: string): void {
    this.mostrar('exito', texto);
  }

  error(texto: string): void {
    this.mostrar('error', texto, 7000);
  }

  info(texto: string): void {
    this.mostrar('info', texto);
  }

  cerrar(id: number): void {
    this.toasts.update((lista) => lista.filter((t) => t.id !== id));
  }

  private mostrar(tipo: TipoToast, texto: string, duracion = 4500): void {
    // No se repite un aviso idéntico que ya esté en pantalla
    if (this.toasts().some((t) => t.texto === texto && t.tipo === tipo)) return;
    const id = this.siguienteId++;
    this.toasts.update((lista) => [...lista.slice(-3), { id, tipo, texto }]);
    setTimeout(() => this.cerrar(id), duracion);
  }
}
