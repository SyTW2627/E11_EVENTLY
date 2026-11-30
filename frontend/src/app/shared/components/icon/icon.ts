import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { ICONOS, NombreIcono } from '../../icons/iconos';

// Icono del set propio de Evently: <app-icon name="calendario" [size]="20" />.
// Hereda el color del texto. Por defecto es decorativo (aria-hidden); si transmite información
// que no está en el texto de al lado, pasa una etiqueta: <app-icon name="aviso" label="Atención" />.
// Si el icono es el único contenido de un botón, la etiqueta va en el aria-label del botón.
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()"
      fill="none" stroke="currentColor" [attr.stroke-width]="grosor()" stroke-linecap="round" stroke-linejoin="round"
      focusable="false" [attr.role]="label() ? 'img' : null" [attr.aria-label]="label() || null"
      [attr.aria-hidden]="label() ? null : 'true'">
      @for (d of trazos(); track $index) {
        <path [attr.d]="d" />
      }
    </svg>
  `,
  styles: `
    :host { display: inline-flex; flex: none; line-height: 0; vertical-align: middle; }
    svg { display: block; }
  `,
})
export class IconComponent {
  readonly name = input.required<NombreIcono>();
  readonly size = input(20);
  readonly label = input('');

  protected readonly trazos = computed(() => ICONOS[this.name()] ?? []);
  // Trazo de 2 px en tamaños pequeños y algo más fino en grandes para mantener el peso visual
  protected readonly grosor = computed(() => (this.size() >= 32 ? 1.75 : 2));
}
