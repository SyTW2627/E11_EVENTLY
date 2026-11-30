import { ChangeDetectionStrategy, Component, input } from '@angular/core';

// Logotipo de Evently dentro de la app. El símbolo es el mismo de public/brand/logo-mark.svg,
// pero en línea y con los tokens de color; el texto usa la fuente de la app (Manrope 800).
// Es decorativo: el enlace o encabezado que lo contiene aporta el nombre accesible.
@Component({
  selector: 'app-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', class: 'logo', '[class.logo--grande]': 'tamano() >= 48' },
  template: `
    <svg class="logo__simbolo" viewBox="0 0 48 48" [attr.width]="tamano()" [attr.height]="tamano()" focusable="false">
      <rect width="48" height="48" rx="12" class="logo__cuadro" />
      <path d="M15 14v20M15 14h18M15 24h7M15 34h18" class="logo__glifo" />
      <circle cx="32" cy="24" r="4" class="logo__balon" />
    </svg>
    @if (conTexto()) {
      <span class="logo__texto" [style.font-size.px]="tamano() * 0.62">Evently</span>
    }
  `,
  styles: `
    :host { display: inline-flex; align-items: center; gap: 0.3em; line-height: 1; }
    :host(.logo--grande) .logo__simbolo { filter: drop-shadow(0 8px 16px rgb(11 93 59 / 0.22)); }
    .logo__simbolo { display: block; flex: none; }
    .logo__cuadro { fill: var(--color-marca); }
    .logo__glifo { fill: none; stroke: var(--color-texto-sobre-marca); stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
    .logo__balon { fill: var(--color-texto-sobre-marca); }
    .logo__texto {
      margin-left: 0.15em;
      font-weight: var(--peso-extranegrita);
      letter-spacing: -0.01em;
      color: var(--color-texto);
    }
  `,
})
export class LogoComponent {
  readonly tamano = input(34);
  readonly conTexto = input(true);
}
