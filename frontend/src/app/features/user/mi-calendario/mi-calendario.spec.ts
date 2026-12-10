import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { MiCalendarioComponent } from './mi-calendario';
import { UsuariosService } from '../../../core/services/usuarios';
import { RespuestaCalendario } from '../../../core/models/calendario.model';
import { mesDe, mesParam, sumarMeses } from '../../../core/utils/calendario.utils';

describe('MiCalendarioComponent', () => {
  let fixture: ComponentFixture<MiCalendarioComponent>;
  let calendario: ReturnType<typeof vi.fn>;
  const mesActual = mesDe(new Date());
  const respuesta = (eventos: RespuestaCalendario['eventos'] = []): RespuestaCalendario => ({ mes: mesParam(mesActual), desde: '', hasta: '', eventos });

  async function crear() {
    await TestBed.configureTestingModule({
      imports: [MiCalendarioComponent],
      providers: [provideRouter([]), { provide: UsuariosService, useValue: { calendario } }],
    }).compileComponents();
    fixture = TestBed.createComponent(MiCalendarioComponent);
    fixture.detectChanges();
  }

  const raiz = () => fixture.nativeElement as HTMLElement;

  it('pide los eventos del mes actual y muestra el estado vacío', async () => {
    calendario = vi.fn().mockReturnValue(of(respuesta()));
    await crear();
    expect(calendario).toHaveBeenCalledWith(mesParam(mesActual));
    expect(raiz().querySelector('h2')!.textContent).toBe('Mi calendario');
    expect(raiz().textContent).toContain('No tienes eventos en este mes.');
  });

  it('al cambiar de mes recarga solo ese mes y muestra la carga mientras tanto', async () => {
    const siguiente = new Subject<RespuestaCalendario>();
    calendario = vi.fn().mockReturnValueOnce(of(respuesta())).mockReturnValueOnce(siguiente);
    await crear();
    raiz().querySelector<HTMLButtonElement>('[aria-label="Mes siguiente"]')!.click();
    fixture.detectChanges();
    expect(calendario).toHaveBeenLastCalledWith(mesParam(sumarMeses(mesActual, 1)));
    expect(raiz().textContent).toContain('Cargando eventos…');
    expect(raiz().querySelector('.calendario')!.getAttribute('aria-busy')).toBe('true');
    siguiente.next(respuesta());
    fixture.detectChanges();
    expect(raiz().textContent).not.toContain('Cargando eventos…');
  });

  it('si falla muestra el error y «Reintentar» vuelve a pedir el mes', async () => {
    calendario = vi.fn().mockReturnValueOnce(throwError(() => ({ status: 0, mensaje: 'Sin conexión' }))).mockReturnValue(of(respuesta()));
    await crear();
    expect(raiz().querySelector('[role="alert"]')!.textContent).toContain('Sin conexión');
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.includes('Reintentar'))!.click();
    fixture.detectChanges();
    expect(calendario).toHaveBeenCalledTimes(2);
    expect(raiz().querySelector('[role="alert"]')).toBeNull();
  });
});
