import { Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast';
import { IconComponent } from '../icon/icon';

// Pila de avisos breves (esquina inferior). Los errores se anuncian como alerta a los lectores de pantalla.
@Component({
  selector: 'app-toasts',
  imports: [IconComponent],
  template: `
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast toast--{{ toast.tipo }}" [attr.role]="toast.tipo === 'error' ? 'alert' : 'status'">
          <app-icon class="toast__icono" [name]="toast.tipo === 'exito' ? 'exito' : toast.tipo === 'error' ? 'error' : 'info'" [size]="22" />
          <p class="toast__texto">{{ toast.texto }}</p>
          <button type="button" class="toast__cerrar" (click)="toastService.cerrar(toast.id)" aria-label="Cerrar aviso"><app-icon name="cerrar" [size]="18" /></button>
        </div>
      }
    </div>
  `,
  styleUrl: './toasts.scss',
})
export class ToastsComponent {
  protected toastService = inject(ToastService);
}
