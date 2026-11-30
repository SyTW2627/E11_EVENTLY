import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Header } from '../header/header';
import { Footer } from '../footer/footer';
import { ToastsComponent } from '../../shared/components/toasts/toasts';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Header, Footer, ToastsComponent],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss'
})
export class MainLayoutComponent {}
