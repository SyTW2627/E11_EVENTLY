import { Component, computed, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../shared/components/icon/icon';
import { claseDeporte, iconoDeporte } from '../../shared/icons/deportes';
import { ICONO_ESTADO } from '../../shared/icons/estados';
import { Evento } from '../../core/models';
import {
  NOMBRE_ESTADO,
  estadoEvento,
  estaInscrito,
  esOrganizador,
  nombreDisciplina,
  nombreNivel,
  plazasLibres,
  porcentajeOcupacion,
} from '../../core/utils/evento.utils';

// Tarjeta de un evento del tablón. El estado (inscrito, organizador, completo...) se deriva
// siempre de los datos del evento y del usuario de la sesión, nunca de un estado local.
@Component({
  selector: 'app-event-card',
  imports: [DatePipe, RouterLink, IconComponent],
  templateUrl: './event-card.html',
  styleUrls: ['./event-card.scss']
})
export class EventCardComponent {
  readonly evento = input.required<Evento>();
  readonly usuarioId = input<string | null>(null);
  readonly cargandoAccion = input(false);

  readonly apuntarse = output<void>();
  readonly darseDeBaja = output<void>();

  readonly estado = computed(() => estadoEvento(this.evento()));
  readonly nombreEstado = computed(() => NOMBRE_ESTADO[this.estado()]);
  readonly inscritos = computed(() => this.evento().inscritos?.length ?? 0);
  readonly plazas = computed(() => plazasLibres(this.evento()));
  readonly porcentaje = computed(() => porcentajeOcupacion(this.evento()));
  readonly casiLleno = computed(() => this.estado() === 'abierto' && this.porcentaje() >= 75);
  readonly organizo = computed(() => esOrganizador(this.evento(), this.usuarioId()));
  readonly inscrito = computed(() => estaInscrito(this.evento(), this.usuarioId()));
  readonly disciplina = computed(() => nombreDisciplina(this.evento().disciplina));
  readonly nivel = computed(() => nombreNivel(this.evento().nivel));
  readonly iconoDeporte = computed(() => iconoDeporte(this.evento().disciplina));
  readonly claseDeporte = computed(() => claseDeporte(this.evento().disciplina));
  readonly iconoEstado = computed(() => ICONO_ESTADO[this.estado()]);
}
