import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth';
import { ToastService } from '../../core/services/toast';
import { IconComponent } from '../../shared/components/icon/icon';
import { LogoComponent } from '../../shared/components/logo/logo';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, IconComponent, LogoComponent],
  templateUrl: './header.html',
  styleUrl: './header.scss',
  host: { '(document:keydown.escape)': 'menuAbierto.set(false)' },
})
export class Header {
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly usuario = this.authService.usuario;

  // Reactivo: la cabecera cambia en cuanto se inicia o se cierra la sesión.
  readonly estaAutenticado = this.authService.estaAutenticado;

  // Menú desplegable en móvil
  readonly menuAbierto = signal(false);

  constructor() {
    // Al navegar se cierra el menú móvil
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.menuAbierto.set(false));
  }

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
    this.menuAbierto.set(false);
    this.authService.logout();
    this.toast.info('Has cerrado la sesión.');
    this.router.navigate(['/login']);
  }
}
