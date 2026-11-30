import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth';
import { ToastService } from '../core/services/toast';
import { esErrorApp, mensajeDeError } from '../core/models';
import { IconComponent } from '../shared/components/icon/icon';
import { LogoComponent } from '../shared/components/logo/logo';

// Comprueba que las dos contraseñas coinciden
export function passwordsIguales(form: AbstractControl): ValidationErrors | null {
  const password = form.get('password')?.value;
  const confirmPassword = form.get('confirmPassword')?.value;
  return password === confirmPassword ? null : { mismatch: true };
}

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, LogoComponent],
  templateUrl: './registro.html',
  styleUrl: './registro.scss'
})
export class RegistroComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private authService = inject(AuthService);
  private toast = inject(ToastService);

  readonly enviando = signal(false);
  readonly errorMensaje = signal('');

  registroForm = this.fb.nonNullable.group(
    {
      nombre: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    },
    { validators: passwordsIguales }
  );

  // Se mantiene por compatibilidad con los tests existentes
  passwordsMatchValidator = passwordsIguales;

  onSubmit() {
    if (this.registroForm.invalid) {
      this.registroForm.markAllAsTouched();
      return;
    }
    if (this.enviando()) return;

    // confirmPassword solo se usa en el formulario; la API recibe nombre, email y password
    const { confirmPassword, ...datosRegistro } = this.registroForm.getRawValue();
    datosRegistro.nombre = datosRegistro.nombre.trim();

    this.enviando.set(true);
    this.errorMensaje.set('');
    this.authService.registrarUsuario(datosRegistro).subscribe({
      next: () => {
        this.enviando.set(false);
        this.toast.exito('Cuenta creada. ¡Bienvenido a Evently!');
        this.router.navigate(['/onboarding']);
      },
      error: (error: unknown) => {
        this.enviando.set(false);
        // Si el backend señala un campo concreto, se muestra junto al campo
        if (esErrorApp(error) && error.detalles) {
          for (const [campo, mensaje] of Object.entries(error.detalles)) {
            this.registroForm.get(campo)?.setErrors({ servidor: mensaje });
          }
        }
        this.errorMensaje.set(mensajeDeError(error, 'No se ha podido crear la cuenta.'));
      }
    });
  }
}
