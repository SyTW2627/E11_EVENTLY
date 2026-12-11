import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, vi } from 'vitest';
import { ChatEventoComponent, INTERVALO_SONDEO } from './chat-evento';
import { ChatService, ManejadoresChat } from '../../../core/services/chat';
import { MensajeChat, RespuestaMensajes } from '../../../core/models/mensaje.model';

registerLocaleData(localeEs);

const hoy = new Date();
// Los _id crecen con el tiempo como en MongoDB
const mensaje = (n: number, cambios: Partial<MensajeChat> = {}): MensajeChat => ({
  _id: `66000000000000000000${String(n).padStart(4, '0')}`,
  evento: 'e1',
  autor: { _id: 'otro', nombre: 'Marta' },
  texto: `Mensaje ${n}`,
  borrado: false,
  esOrganizador: false,
  createdAt: new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate(), 10, n).toISOString(),
  ...cambios,
});
const respuesta = (mensajes: MensajeChat[], extra: Partial<RespuestaMensajes> = {}): RespuestaMensajes => ({
  mensajes, hayMas: false, cursor: null, soloLectura: false, motivoSoloLectura: null, rol: 'inscrito', ...extra,
});

describe('ChatEventoComponent', () => {
  let fixture: ComponentFixture<ChatEventoComponent>;
  let chat: { listar: ReturnType<typeof vi.fn>; enviar: ReturnType<typeof vi.fn>; borrar: ReturnType<typeof vi.fn>; conectar: ReturnType<typeof vi.fn> };
  let on: ManejadoresChat;
  let cerrar: ReturnType<typeof vi.fn>;

  async function crear(entradas: { participa?: boolean; organizo?: boolean; autenticado?: boolean } = {}, primera = respuesta([mensaje(2, { esOrganizador: true, autor: { _id: 'org', nombre: 'Olga' } }), mensaje(1, { autor: { _id: 'yo', nombre: 'Yo' } })])) {
    cerrar = vi.fn();
    chat = {
      listar: vi.fn().mockReturnValue(of(primera)),
      enviar: vi.fn(),
      borrar: vi.fn().mockReturnValue(of({})),
      conectar: vi.fn().mockImplementation((_id: string, manejadores: ManejadoresChat) => {
        on = manejadores;
        return { cerrar };
      }),
    };
    await TestBed.configureTestingModule({
      imports: [ChatEventoComponent],
      providers: [provideRouter([]), { provide: LOCALE_ID, useValue: 'es' }, { provide: ChatService, useValue: chat }],
    }).compileComponents();
    fixture = TestBed.createComponent(ChatEventoComponent);
    fixture.componentRef.setInput('eventoId', 'e1');
    fixture.componentRef.setInput('participa', entradas.participa ?? true);
    fixture.componentRef.setInput('autenticado', entradas.autenticado ?? true);
    fixture.componentRef.setInput('usuarioId', 'yo');
    fixture.componentRef.setInput('organizo', entradas.organizo ?? false);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const raiz = () => fixture.nativeElement as HTMLElement;
  const burbujas = () => Array.from(raiz().querySelectorAll<HTMLElement>('.burbuja'));
  const campo = () => raiz().querySelector<HTMLTextAreaElement>('textarea')!;
  const botonEnviar = () => raiz().querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const escribir = (texto: string) => {
    campo().value = texto;
    campo().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const pulsar = (key: string, shiftKey = false) => {
    const ev = new KeyboardEvent('keydown', { key, shiftKey, cancelable: true });
    campo().dispatchEvent(ev);
    fixture.detectChanges();
    return ev;
  };

  afterEach(() => vi.useRealTimers());

  it('sin participar muestra el chat bloqueado y no pide mensajes ni se conecta', async () => {
    await crear({ participa: false, autenticado: false });
    expect(raiz().textContent).toContain('Inscríbete para participar en el chat');
    expect(raiz().querySelector('a')!.getAttribute('href')).toBe('/login?redirect=%2Feventos%2Fe1');
    expect(raiz().querySelector('[role="log"]')).toBeNull();
    expect(chat.listar).not.toHaveBeenCalled();
    expect(chat.conectar).not.toHaveBeenCalled();
  });

  it('muestra los mensajes en orden cronológico con autor, hora, insignia y estilo propio', async () => {
    await crear();
    const log = raiz().querySelector('[role="log"]')!;
    expect(log.getAttribute('aria-live')).toBe('polite');
    expect(log.getAttribute('aria-label')).toBe('Mensajes del chat');
    const [primero, segundo] = burbujas();
    expect(primero.textContent).toContain('Tú');
    expect(primero.classList).toContain('burbuja--propia');
    expect(primero.querySelector('time')!.textContent).toBe('10:01');
    expect(segundo.textContent).toContain('Olga');
    expect(segundo.textContent).toContain('Organizador');
    expect(segundo.classList).not.toContain('burbuja--propia');
    expect(raiz().querySelector('label')!.textContent).toBe('Escribe un mensaje');
  });

  it('estado vacío: «Sé el primero en escribir»', async () => {
    await crear({}, respuesta([]));
    expect(raiz().textContent).toContain('Sé el primero en escribir');
  });

  it('el texto se pinta como texto, nunca como HTML', async () => {
    await crear({}, respuesta([mensaje(1, { texto: '<img src=x onerror="alert(1)"><b>hola</b>' })]));
    expect(raiz().querySelector('.burbuja img, .burbuja b')).toBeNull();
    expect(burbujas()[0].querySelector('.burbuja__texto')!.textContent).toBe('<img src=x onerror="alert(1)"><b>hola</b>');
  });

  it('Enter envía, Mayús+Enter no; el botón se desactiva mientras envía y el mensaje aparece', async () => {
    await crear();
    const peticion = new Subject<{ mensaje: MensajeChat }>();
    chat.enviar.mockReturnValue(peticion);
    expect(botonEnviar().disabled).toBe(true); // vacío
    escribir('Llevo balón');
    expect(pulsar('Enter', true).defaultPrevented).toBe(false);
    expect(chat.enviar).not.toHaveBeenCalled();
    expect(pulsar('Enter').defaultPrevented).toBe(true);
    expect(chat.enviar).toHaveBeenCalledWith('e1', 'Llevo balón');
    expect(botonEnviar().disabled).toBe(true);
    expect(botonEnviar().textContent).toContain('Enviando…');
    pulsar('Enter'); // no se envía dos veces
    expect(chat.enviar).toHaveBeenCalledTimes(1);

    peticion.next({ mensaje: mensaje(3, { autor: { _id: 'yo', nombre: 'Yo' }, texto: 'Llevo balón' }) });
    fixture.detectChanges();
    expect(burbujas().at(-1)!.textContent).toContain('Llevo balón');
    expect(campo().value).toBe('');
    // Si además llega por el socket, no se duplica
    on.mensaje(mensaje(3, { autor: { _id: 'yo', nombre: 'Yo' }, texto: 'Llevo balón' }));
    fixture.detectChanges();
    expect(burbujas()).toHaveLength(3);
  });

  it('contador de caracteres: más de 500 marca el exceso y no deja enviar', async () => {
    await crear();
    escribir('a'.repeat(500));
    expect(raiz().querySelector('#chat-contador')!.textContent).toContain('500/500');
    expect(botonEnviar().disabled).toBe(false);
    escribir('a'.repeat(501));
    expect(raiz().querySelector('.chat__contador--excedido')).not.toBeNull();
    expect(campo().getAttribute('aria-invalid')).toBe('true');
    expect(botonEnviar().disabled).toBe(true);
  });

  it('si el envío falla muestra el error y conserva el texto', async () => {
    await crear();
    chat.enviar.mockReturnValue(throwError(() => ({ status: 429, mensaje: 'Estás enviando mensajes muy rápido. Espera 30 s.' })));
    escribir('hola');
    pulsar('Enter');
    expect(raiz().querySelector('[role="alert"]')!.textContent).toContain('muy rápido');
    expect(campo().value).toBe('hola');
  });

  it('recibe mensajes y borrados en tiempo real', async () => {
    await crear();
    on.mensaje(mensaje(5, { texto: 'En directo' }));
    fixture.detectChanges();
    expect(burbujas().at(-1)!.textContent).toContain('En directo');
    on.borrado(mensaje(5)._id);
    fixture.detectChanges();
    expect(burbujas().at(-1)!.textContent).toContain('Mensaje eliminado');
    expect(burbujas().at(-1)!.classList).toContain('burbuja--borrada');
  });

  it('«Cargar mensajes anteriores» pide la página anterior con el cursor y la antepone', async () => {
    await crear({}, respuesta([mensaje(10), mensaje(9)], { hayMas: true, cursor: mensaje(9)._id }));
    chat.listar.mockReturnValue(of(respuesta([mensaje(8), mensaje(7)])));
    const boton = Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.includes('Cargar mensajes anteriores'))!;
    boton.click();
    fixture.detectChanges();
    expect(chat.listar).toHaveBeenLastCalledWith('e1', mensaje(9)._id);
    expect(burbujas().map((b) => b.querySelector('.burbuja__texto')!.textContent)).toEqual(['Mensaje 7', 'Mensaje 8', 'Mensaje 9', 'Mensaje 10']);
    expect(raiz().textContent).not.toContain('Cargar mensajes anteriores');
  });

  it('un 403 de la API o la expulsión por el socket bloquean el chat', async () => {
    await crear();
    on.expulsado();
    fixture.detectChanges();
    expect(raiz().textContent).toContain('Inscríbete para participar en el chat');
    expect(cerrar).toHaveBeenCalled();

    TestBed.resetTestingModule();
    await crear();
    chat.enviar.mockReturnValue(throwError(() => ({ status: 403, mensaje: 'Inscríbete en el evento para participar en el chat' })));
    escribir('hola');
    pulsar('Enter');
    expect(raiz().textContent).toContain('Inscríbete para participar en el chat');
  });

  it('solo lectura: oculta el formulario y explica el motivo (también si llega por el socket)', async () => {
    await crear({}, respuesta([mensaje(1)], { soloLectura: true, motivoSoloLectura: 'El evento ya ha terminado: el chat es de solo lectura.' }));
    expect(raiz().querySelector('textarea')).toBeNull();
    expect(raiz().textContent).toContain('El evento ya ha terminado');

    TestBed.resetTestingModule();
    await crear();
    on.soloLectura('El evento está cancelado: el chat es de solo lectura.');
    fixture.detectChanges();
    expect(raiz().querySelector('textarea')).toBeNull();
    expect(raiz().textContent).toContain('cancelado');
  });

  it('sin tiempo real consulta la API cada 5 s y deja de hacerlo al reconectar', async () => {
    await crear();
    vi.useFakeTimers();
    on.conexion('reconectando', false);
    fixture.detectChanges();
    expect(raiz().querySelector('[role="status"]')!.textContent).toContain('Reconectando…');
    chat.listar.mockClear();
    chat.listar.mockReturnValue(of(respuesta([mensaje(3, { texto: 'Llegó por sondeo' })])));
    vi.advanceTimersByTime(INTERVALO_SONDEO * 2);
    expect(chat.listar).toHaveBeenCalledTimes(2);
    fixture.detectChanges();
    expect(raiz().textContent).toContain('Llegó por sondeo');

    on.conexion('conectado', true); // sincroniza una vez y para
    fixture.detectChanges();
    expect(chat.listar).toHaveBeenCalledTimes(3);
    vi.advanceTimersByTime(INTERVALO_SONDEO * 3);
    expect(chat.listar).toHaveBeenCalledTimes(3);
    expect(raiz().querySelector('[role="status"]')).toBeNull();
  });

  it('el autor puede borrar sus mensajes; el organizador, cualquiera', async () => {
    await crear();
    const borrar = burbujas().map((b) => b.querySelector('button[aria-label^="Eliminar"]'));
    expect(borrar[0]!.getAttribute('aria-label')).toBe('Eliminar mensaje de ti');
    expect(borrar[1]).toBeNull(); // de Olga
    (borrar[0] as HTMLButtonElement).click();
    fixture.componentInstance.confirmarBorrado();
    fixture.detectChanges();
    expect(chat.borrar).toHaveBeenCalledWith('e1', mensaje(1)._id);
    expect(burbujas()[0].textContent).toContain('Mensaje eliminado');

    TestBed.resetTestingModule();
    await crear({ organizo: true });
    expect(burbujas()[1].querySelector('button')!.getAttribute('aria-label')).toBe('Eliminar mensaje de Olga');
  });

  it('al dejar de participar cierra la conexión y muestra el bloqueo', async () => {
    await crear();
    fixture.componentRef.setInput('participa', false);
    fixture.detectChanges();
    expect(cerrar).toHaveBeenCalled();
    expect(raiz().textContent).toContain('Inscríbete para participar en el chat');
  });
});
