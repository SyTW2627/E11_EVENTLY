import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast';

// Pila de avisos breves (esquina inferior). Los errores se anuncian como alerta a los lectores de pantalla.
@Component({
  selector: 'app-toasts',
  template: `
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast toast--{{ toast.tipo }}" [attr.role]="toast.tipo === 'error' ? 'alert' : 'status'">
          <span class="toast__icono" aria-hidden="true">{{ toast.tipo === 'exito' ? '✓' : toast.tipo === 'error' ? '!' : 'i' }}</span>
          <p class="toast__texto">{{ toast.texto }}</p>
          <button type="button" class="toast__cerrar" (click)="toastService.cerrar(toast.id)" aria-label="Cerrar aviso">×</button>
        </div>
      }
    </div>
  `,
  styleUrl: './toasts.scss',
})
export class ToastsComponent {
  protected toastService = inject(ToastService);
}
