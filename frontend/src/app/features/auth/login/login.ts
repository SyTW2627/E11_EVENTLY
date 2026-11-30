import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth';
import { ToastService } from '../../../core/services/toast';
import { mensajeDeError } from '../../../core/models';
import { IconComponent } from '../../../shared/components/icon/icon';
import { LogoComponent } from '../../../shared/components/logo/logo';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, LogoComponent],
  templateUrl: './login.html',
  styleUrls: ['./login.scss']
})
export class LoginComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly enviando = signal(false);
  readonly errorMensaje = signal('');

  // El login solo pide email y contraseña
  loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  onSubmit() {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }
    if (this.enviando()) return;

    this.enviando.set(true);
    this.errorMensaje.set('');
    this.authService.iniciarSesion(this.loginForm.getRawValue()).subscribe({
      next: (respuesta) => {
        this.enviando.set(false);
        const nombre = respuesta.usuario?.nombre;
        this.toast.exito(nombre ? `¡Hola de nuevo, ${nombre}!` : '¡Hola de nuevo!');
        this.router.navigateByUrl(this.destinoTrasLogin());
      },
      error: (error: unknown) => {
        this.enviando.set(false);
        this.errorMensaje.set(mensajeDeError(error, 'No se ha podido iniciar sesión.'));
      }
    });
  }

  // Solo se aceptan redirecciones internas para evitar redirecciones abiertas a otros dominios.
  private destinoTrasLogin(): string {
    const redirect = this.route.snapshot.queryParamMap.get('redirect');
    return redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/eventos';
  }
}
