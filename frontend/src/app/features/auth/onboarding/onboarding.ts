import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/components/icon/icon';
import { LogoComponent } from '../../../shared/components/logo/logo';

@Component({
  selector: 'app-onboarding',
  imports: [RouterLink, IconComponent, LogoComponent],
  templateUrl: './onboarding.html',
  styleUrl: './onboarding.scss'
})
export class OnboardingComponent {
  private router = inject(Router);

  comenzar() {
    // Cuando el usuario termine de leer, lo llevamos a configurar su perfil
    this.router.navigate(['/perfil']);
  }
}