import { Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { IconComponent } from '../icon/icon';

// Diálogo modal de confirmación basado en <dialog> nativo: atrapa el foco, se cierra con Escape
// y devuelve el foco al elemento que lo abrió.
@Component({
  selector: 'app-confirm-dialog',
  imports: [IconComponent],
  template: `
    <dialog #dialogo class="dialogo" [attr.aria-labelledby]="idTitulo" [attr.aria-describedby]="idTexto"
      (cancel)="$event.preventDefault(); cancelar.emit()" (click)="alPulsarFondo($event)">
      <div class="dialogo__contenido">
        <span class="dialogo__icono" [class.dialogo__icono--peligro]="peligroso()" aria-hidden="true">
          <app-icon [name]="peligroso() ? 'aviso' : 'info'" [size]="24" />
        </span>
        <h2 [id]="idTitulo" class="dialogo__titulo">{{ titulo() }}</h2>
        <p [id]="idTexto" class="dialogo__texto">{{ texto() }}</p>
        <div class="dialogo__acciones">
          <button type="button" class="btn btn--fantasma" (click)="cancelar.emit()" [disabled]="procesando()">
            {{ textoCancelar() }}
          </button>
          <button type="button" class="btn" [class.btn--peligro]="peligroso()" [class.btn--primario]="!peligroso()"
            (click)="confirmar.emit()" [disabled]="procesando()" [attr.aria-busy]="procesando()">
            {{ procesando() ? 'Procesando…' : textoConfirmar() }}
          </button>
        </div>
      </div>
    </dialog>
  `,
  styleUrl: './confirm-dialog.scss',
})
export class ConfirmDialogComponent {
  private static contador = 0;
  protected readonly idTitulo = `dialogo-titulo-${++ConfirmDialogComponent.contador}`;
  protected readonly idTexto = `dialogo-texto-${ConfirmDialogComponent.contador}`;

  readonly abierto = input(false);
  readonly titulo = input.required<string>();
  readonly texto = input('');
  readonly textoConfirmar = input('Confirmar');
  readonly textoCancelar = input('Volver');
  readonly peligroso = input(false);
  readonly procesando = input(false);

  readonly confirmar = output<void>();
  readonly cancelar = output<void>();

  private dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');

  constructor() {
    effect(() => {
      const dialogo = this.dialogo().nativeElement;
      // jsdom (tests) no implementa showModal: se usa el atributo open como alternativa
      if (this.abierto() && !dialogo.open) {
        if (typeof dialogo.showModal === 'function') dialogo.showModal();
        else dialogo.setAttribute('open', '');
      } else if (!this.abierto() && dialogo.open) {
        if (typeof dialogo.close === 'function') dialogo.close();
        else dialogo.removeAttribute('open');
      }
    });
  }

  // Pulsar fuera del contenido (sobre el fondo) equivale a cancelar
  protected alPulsarFondo(evento: MouseEvent): void {
    if (evento.target === this.dialogo().nativeElement && !this.procesando()) this.cancelar.emit();
  }
}
