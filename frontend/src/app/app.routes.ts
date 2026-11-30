import { Routes } from '@angular/router';
import { MainLayoutComponent } from './layout/main-layout/main-layout';
import { authGuard, invitadoGuard } from './core/guards/auth-guard';

// Todas las pantallas se cargan bajo demanda (lazy loading) salvo el layout.
export const routes: Routes = [
  {
    path: '',
    component: MainLayoutComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'eventos' },

      // Solo para invitados
      {
        path: 'login',
        title: 'Iniciar sesión · Evently',
        canActivate: [invitadoGuard],
        loadComponent: () => import('./features/auth/login/login').then((m) => m.LoginComponent),
      },
      {
        path: 'registro',
        title: 'Crear cuenta · Evently',
        canActivate: [invitadoGuard],
        loadComponent: () => import('./registro/registro').then((m) => m.RegistroComponent),
      },

      // Lectura pública: el tablón y la ficha de un evento se pueden ver sin sesión
      {
        path: 'eventos',
        title: 'Eventos · Evently',
        loadComponent: () => import('./pages/event-board/event-board').then((m) => m.EventBoardComponent),
      },
      {
        path: 'eventos/nuevo',
        title: 'Publicar evento · Evently',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/events/event-publish/event-publish').then((m) => m.EventPublishComponent),
      },
      {
        path: 'eventos/:id',
        title: 'Evento · Evently',
        loadComponent: () => import('./features/events/event-detail/event-detail').then((m) => m.EventDetailComponent),
      },
      {
        path: 'eventos/:id/editar',
        title: 'Editar evento · Evently',
        canActivate: [authGuard],
        loadComponent: () =>
          import('./features/events/event-publish/event-publish').then((m) => m.EventPublishComponent),
      },

      // Requieren sesión
      {
        path: 'perfil',
        title: 'Mi perfil · Evently',
        canActivate: [authGuard],
        loadComponent: () => import('./features/user/profile/profile').then((m) => m.ProfileComponent),
      },
      {
        path: 'onboarding',
        title: 'Bienvenida · Evently',
        canActivate: [authGuard],
        loadComponent: () => import('./features/auth/onboarding/onboarding').then((m) => m.OnboardingComponent),
      },

      // Rutas antiguas, se mantienen para no romper enlaces guardados
      { path: 'tablon', redirectTo: 'eventos' },
      { path: 'publicar', redirectTo: 'eventos/nuevo' },

      {
        path: '**',
        title: 'Página no encontrada · Evently',
        loadComponent: () => import('./features/no-encontrada/no-encontrada').then((m) => m.NoEncontradaComponent),
      },
    ],
  },
];
