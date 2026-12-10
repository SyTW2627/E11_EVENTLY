import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { UsuariosService } from '../../../core/services/usuarios';
import { ToastService } from '../../../core/services/toast';
import {
  Disciplina,
  Evento,
  Nivel,
  OPCIONES_DISCIPLINA,
  OPCIONES_NIVEL,
  Usuario,
  esErrorApp,
  mensajeDeError,
} from '../../../core/models';
import { NOMBRE_ESTADO, estadoEvento, nombreDisciplina } from '../../../core/utils/evento.utils';
import { IconComponent } from '../../../shared/components/icon/icon';
import { IlustracionComponent } from '../../../shared/components/ilustracion/ilustracion';
import { claseDeporte, iconoDeporte } from '../../../shared/icons/deportes';
import { ICONO_ESTADO } from '../../../shared/icons/estados';
import { NombreIcono } from '../../../shared/icons/iconos';
import { PreferenciaTema, TemaService } from '../../../core/services/tema';
import { MiCalendarioComponent } from '../mi-calendario/mi-calendario';

type Pestana = 'organizados' | 'inscripciones';

// Perfil del usuario de la sesión: datos editables y sus eventos (organizados e inscripciones).
@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, IconComponent, IlustracionComponent, MiCalendarioComponent],
  templateUrl: './profile.html',
  styleUrl: './profile.scss'
})
export class ProfileComponent implements OnInit {
  protected readonly tema = inject(TemaService);
  readonly opcionesTema: { valor: PreferenciaTema; nombre: string; icono: NombreIcono }[] = [
    { valor: 'sistema', nombre: 'Automático', icono: 'pantalla' },
    { valor: 'claro', nombre: 'Claro', icono: 'sol' },
    { valor: 'oscuro', nombre: 'Oscuro', icono: 'luna' },
  ];

  private fb = inject(FormBuilder);
  private usuariosService = inject(UsuariosService);
  private toast = inject(ToastService);

  readonly disciplinas = OPCIONES_DISCIPLINA;
  readonly niveles = OPCIONES_NIVEL;

  readonly usuario = signal<Usuario | null>(null);
  readonly cargandoPerfil = signal(true);
  readonly errorPerfil = signal('');
  readonly guardando = signal(false);
  readonly errorGuardado = signal('');

  readonly pestana = signal<Pestana>('organizados');
  readonly organizados = signal<Evento[]>([]);
  readonly inscripciones = signal<Evento[]>([]);
  readonly cargandoEventos = signal(true);
  readonly errorEventos = signal('');

  readonly iniciales = computed(() =>
    (this.usuario()?.nombre ?? '?')
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('')
  );
  readonly listaActual = computed(() => (this.pestana() === 'organizados' ? this.organizados() : this.inscripciones()));

  profileForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
    nivel: ['principiante' as Nivel, Validators.required],
    disciplinas: [[] as Disciplina[]],
    zona: ['', [Validators.maxLength(60)]],
  });

  ngOnInit() {
    this.cargarPerfil();
    this.cargarEventos();
  }

  cargarPerfil(): void {
    this.cargandoPerfil.set(true);
    this.errorPerfil.set('');
    this.usuariosService.perfil().subscribe({
      next: ({ usuario }) => {
        this.usuario.set(usuario);
        this.rellenar(usuario);
        this.cargandoPerfil.set(false);
      },
      error: (err) => {
        this.errorPerfil.set(mensajeDeError(err, 'No se pudo cargar tu perfil.'));
        this.cargandoPerfil.set(false);
      },
    });
  }

  cargarEventos(): void {
    this.cargandoEventos.set(true);
    this.errorEventos.set('');
    let pendientes = 2;
    const terminar = () => {
      if (--pendientes === 0) this.cargandoEventos.set(false);
    };
    const fallar = (err: unknown) => {
      this.errorEventos.set(mensajeDeError(err, 'No se pudieron cargar tus eventos.'));
      terminar();
    };
    this.usuariosService.misEventos().subscribe({ next: (r) => { this.organizados.set(r.eventos); terminar(); }, error: fallar });
    this.usuariosService.misInscripciones().subscribe({ next: (r) => { this.inscripciones.set(r.eventos); terminar(); }, error: fallar });
  }

  private rellenar(usuario: Usuario): void {
    this.profileForm.reset({
      nombre: usuario.nombre,
      nivel: usuario.nivel,
      disciplinas: usuario.preferencias?.disciplinas ?? [],
      zona: usuario.preferencias?.zona ?? '',
    });
  }

  // Ayudantes para la plantilla de la lista de eventos
  estadoDe(evento: Evento) {
    return estadoEvento(evento);
  }

  textoEstado(evento: Evento): string {
    return NOMBRE_ESTADO[estadoEvento(evento)];
  }

  disciplinaDe(evento: Evento): string {
    return nombreDisciplina(evento.disciplina);
  }

  iconoEstadoDe(evento: Evento) {
    return ICONO_ESTADO[estadoEvento(evento)];
  }

  claseDeporteDe(evento: Evento): string {
    return claseDeporte(evento.disciplina);
  }

  iconoDeporte(disciplina: string) {
    return iconoDeporte(disciplina);
  }

  tieneDisciplina(valor: Disciplina): boolean {
    return this.profileForm.controls.disciplinas.value.includes(valor);
  }

  alternarDisciplina(valor: Disciplina): void {
    const actuales = this.profileForm.controls.disciplinas.value;
    const nuevas = actuales.includes(valor) ? actuales.filter((d) => d !== valor) : [...actuales, valor];
    this.profileForm.controls.disciplinas.setValue(nuevas);
    this.profileForm.markAsDirty();
  }

  descartarCambios(): void {
    const usuario = this.usuario();
    if (usuario) this.rellenar(usuario);
    this.errorGuardado.set('');
  }

  onSubmit() {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    if (this.guardando()) return;

    const v = this.profileForm.getRawValue();
    this.guardando.set(true);
    this.errorGuardado.set('');
    this.usuariosService
      .editarPerfil({ nombre: v.nombre.trim(), nivel: v.nivel, preferencias: { disciplinas: v.disciplinas, zona: v.zona.trim() } })
      .subscribe({
        next: ({ usuario }) => {
          this.usuario.set(usuario);
          this.rellenar(usuario);
          this.guardando.set(false);
          this.toast.exito('Tus datos se han guardado.');
        },
        error: (err) => {
          this.guardando.set(false);
          if (esErrorApp(err) && err.detalles) {
            for (const [campo, mensaje] of Object.entries(err.detalles)) {
              const control = this.profileForm.get(campo.replace('preferencias.', ''));
              control?.setErrors({ servidor: mensaje });
              control?.markAsTouched();
            }
          }
          this.errorGuardado.set(mensajeDeError(err, 'No se pudieron guardar los cambios.'));
        },
      });
  }

  // Pestañas accesibles: flechas izquierda/derecha para cambiar de pestaña
  alPulsarTecla(evento: KeyboardEvent): void {
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
    evento.preventDefault();
    const siguiente: Pestana = this.pestana() === 'organizados' ? 'inscripciones' : 'organizados';
    this.pestana.set(siguiente);
    document.getElementById(`pestana-${siguiente}`)?.focus();
  }
}
