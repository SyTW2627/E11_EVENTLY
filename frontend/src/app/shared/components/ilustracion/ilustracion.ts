import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type NombreIlustracion = 'sin-eventos' | 'sin-resultados' | 'error' | 'no-encontrada' | 'sin-inscripciones';

// Ilustraciones sencillas y propias para estados vacíos, de error y la página 404.
// Mismo lenguaje que los iconos (trazo redondeado) y colores de los tokens. Siempre decorativas.
@Component({
  selector: 'app-ilustracion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 160 112" [attr.width]="ancho()" [attr.height]="ancho() * 0.7" focusable="false">
      <ellipse cx="80" cy="100" rx="58" ry="6" class="sombra" />
      @switch (nombre()) {
        @case ('sin-eventos') {
          <!-- Campo vacío con el balón esperando -->
          <rect x="22" y="18" width="116" height="72" rx="10" class="relleno-suave trazo" />
          <path d="M80 18v72" class="trazo" />
          <circle cx="80" cy="54" r="13" class="trazo" />
          <path d="M22 40h12v28H22M138 40h-12v28h12" class="trazo" />
          <circle cx="112" cy="80" r="12" class="relleno-blanco trazo" />
          <path d="M112 74.5l4.4 3.2-1.7 5.1h-5.4l-1.7-5.1z" class="trazo-fino" />
        }
        @case ('sin-resultados') {
          <!-- Lupa sobre una lista vacía -->
          <rect x="30" y="16" width="70" height="80" rx="10" class="relleno-blanco trazo-suave" />
          <path d="M44 34h42M44 48h30M44 62h36" class="trazo-suave" />
          <circle cx="96" cy="58" r="22" class="relleno-suave trazo" />
          <path d="M112 74l18 18" class="trazo grueso" />
          <path d="M89 51l14 14M103 51L89 65" class="trazo" />
        }
        @case ('error') {
          <!-- Cono de entrenamiento: algo no ha ido bien -->
          <path d="M66 26h28l18 64H48z" class="relleno-aviso trazo-aviso" />
          <path d="M60 50h40M55 70h50" class="trazo-blanco" />
          <path d="M38 90h84" class="trazo grueso" />
          <path d="M28 30l8 6M132 30l-8 6M80 6v10" class="trazo-aviso" />
        }
        @case ('no-encontrada') {
          <!-- Chincheta de mapa y un camino que no lleva a ninguna parte -->
          <path d="M26 92c18-6 22-24 42-22s26 14 46 6" class="trazo-suave discontinuo" />
          <path d="M108 66s-20-17-20-32a20 20 0 0 1 40 0c0 15-20 32-20 32z" class="relleno-suave trazo" />
          <circle cx="108" cy="34" r="7" class="relleno-blanco trazo" />
          <path d="M30 26l12 12M42 26L30 38" class="trazo-aviso grueso" />
        }
        @case ('sin-inscripciones') {
          <!-- Calendario con un hueco libre -->
          <rect x="34" y="20" width="92" height="74" rx="10" class="relleno-blanco trazo" />
          <path d="M34 40h92M56 12v16M104 12v16" class="trazo" />
          <path d="M50 56h12M74 56h12M98 56h12M50 74h12M74 74h12" class="trazo-suave" />
          <circle cx="104" cy="74" r="9" class="relleno-suave trazo" />
          <path d="M104 70v8M100 74h8" class="trazo" />
        }
      }
    </svg>
  `,
  styles: `
    :host { display: block; line-height: 0; }
    svg { display: block; max-width: 100%; height: auto; }
    path, circle, rect, ellipse { stroke-linecap: round; stroke-linejoin: round; }
    .sombra { fill: var(--color-pista-ocupacion); }
    .trazo, .trazo-fino, .trazo-suave, .trazo-aviso, .trazo-blanco { fill: none; stroke-width: 3; }
    .trazo { stroke: var(--color-marca); }
    .trazo-fino { stroke: var(--color-marca); stroke-width: 2; }
    .trazo-suave { stroke: var(--color-borde-control); }
    .trazo-aviso { stroke: var(--color-aviso-barra); }
    .trazo-blanco { stroke: var(--color-superficie); stroke-width: 6; }
    .grueso { stroke-width: 6; }
    .discontinuo { stroke-dasharray: 2 9; }
    .relleno-suave { fill: var(--color-marca-suave-1); }
    .relleno-blanco { fill: var(--color-superficie); }
    .relleno-aviso { fill: var(--color-aviso-barra); }
  `,
})
export class IlustracionComponent {
  readonly nombre = input.required<NombreIlustracion>();
  readonly ancho = input(160);
}
