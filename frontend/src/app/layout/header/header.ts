import { Component, computed, inject } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { AuthService } from '../../core/services/auth';
import { ToastService } from '../../core/services/toast';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly usuario = this.authService.usuario;

  // Reactivo: la cabecera cambia en cuanto se inicia o se cierra la sesión.
  readonly estaAutenticado = this.authService.estaAutenticado;

  get isLoggedIn(): boolean {
    return this.estaAutenticado();
  }

  // Iniciales del usuario para el avatar (máximo dos letras).
  readonly iniciales = computed(() => {
    const nombre = this.usuario()?.nombre?.trim();
    if (!nombre) return '?';
    return nombre
      .split(/\s+/)
      .slice(0, 2)
      .map((parte) => parte.charAt(0).toUpperCase())
      .join('');
  });

  logout() {
    this.authService.logout();
    this.toast.info('Has cerrado la sesión.');
    this.router.navigate(['/login']);
  }
}
