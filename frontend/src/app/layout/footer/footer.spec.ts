import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Footer } from './footer';

describe('FooterComponent', () => {
  let component: Footer;
  let fixture: ComponentFixture<Footer>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Footer],
      providers: [provideRouter([])] // Para los routerLink del pie
    }).compileComponents();

    fixture = TestBed.createComponent(Footer);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('debe crearse correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('debe mostrar el copyright con el año actual', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain(`© ${new Date().getFullYear()} Evently`);
  });

  it('enlaza al tablón y a publicar evento', () => {
    const enlaces = [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav a')].map((a) => a.getAttribute('href'));
    expect(enlaces).toEqual(['/eventos', '/eventos/nuevo']);
  });

  it('muestra el logotipo enlazado al tablón con nombre accesible', () => {
    const logo = (fixture.nativeElement as HTMLElement).querySelector('a.pie__logo');
    expect(logo?.getAttribute('href')).toBe('/eventos');
    expect(logo?.getAttribute('aria-label')).toContain('Evently');
    expect(logo?.querySelector('app-logo')?.getAttribute('aria-hidden')).toBe('true');
  });
});
