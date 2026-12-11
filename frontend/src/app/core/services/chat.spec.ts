import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { vi } from 'vitest';
import { ChatService, FABRICA_SOCKET, ManejadoresChat } from './chat';
import { AuthService } from './auth';

// Socket simulado: guarda los manejadores y permite dispararlos
function socketFalso() {
  const manejadores = new Map<string, (...args: unknown[]) => void>();
  return {
    manejadores,
    emitidos: [] as unknown[][],
    on(evento: string, fn: (...args: unknown[]) => void) { manejadores.set(evento, fn); return this; },
    emit(...args: unknown[]) { this.emitidos.push(args); return this; },
    removeAllListeners: vi.fn(),
    disconnect: vi.fn(),
    disparar(evento: string, ...args: unknown[]) { manejadores.get(evento)!(...args); },
  };
}

describe('ChatService', () => {
  let servicio: ChatService;
  let http: HttpTestingController;
  let socket: ReturnType<typeof socketFalso>;
  let fabrica: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    socket = socketFalso();
    fabrica = vi.fn().mockReturnValue(socket);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { getToken: () => 'jwt-123' } },
        { provide: FABRICA_SOCKET, useValue: fabrica },
      ],
    });
    servicio = TestBed.inject(ChatService);
    http = TestBed.inject(HttpTestingController);
  });

  it('usa los endpoints REST del chat', () => {
    servicio.listar('e1').subscribe();
    http.expectOne('/api/events/e1/mensajes').flush({});
    servicio.listar('e1', 'm9').subscribe();
    http.expectOne('/api/events/e1/mensajes?antes=m9').flush({});
    servicio.enviar('e1', 'hola').subscribe();
    const post = http.expectOne('/api/events/e1/mensajes');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ texto: 'hola' });
    post.flush({});
    servicio.borrar('e1', 'm1').subscribe();
    expect(http.expectOne('/api/events/e1/mensajes/m1').request.method).toBe('DELETE');
    http.verify();
  });

  it('conecta con el JWT, se une a la sala al conectar y reparte los eventos de su evento', () => {
    const on: ManejadoresChat = { mensaje: vi.fn(), borrado: vi.fn(), soloLectura: vi.fn(), expulsado: vi.fn(), conexion: vi.fn() };
    const conexion = servicio.conectar('e1', on);
    const [url, opciones] = fabrica.mock.calls[0];
    expect(url).toBe(window.location.origin);
    expect(opciones.path).toBe('/socket.io');
    const auth = vi.fn();
    opciones.auth(auth);
    expect(auth).toHaveBeenCalledWith({ token: 'jwt-123' });
    expect(on.conexion).toHaveBeenLastCalledWith('conectando', false);

    socket.disparar('connect');
    const [nombre, datos, ack] = socket.emitidos[0] as [string, unknown, (r: unknown) => void];
    expect([nombre, datos]).toEqual(['chat:unirse', { eventoId: 'e1' }]);
    ack({ ok: true });
    expect(on.conexion).toHaveBeenLastCalledWith('conectado', true);

    socket.disparar('chat:mensaje', { _id: 'm1', evento: 'e1' });
    socket.disparar('chat:mensaje', { _id: 'm2', evento: 'otro' });
    expect(on.mensaje).toHaveBeenCalledTimes(1);
    socket.disparar('chat:borrado', { _id: 'm1', evento: 'e1' });
    expect(on.borrado).toHaveBeenCalledWith('m1');
    socket.disparar('chat:estado', { evento: 'e1', soloLectura: true, motivoSoloLectura: 'Cancelado' });
    expect(on.soloLectura).toHaveBeenCalledWith('Cancelado');
    socket.disparar('connect_error', new Error('x'));
    expect(on.conexion).toHaveBeenLastCalledWith('reconectando', false);
    socket.disparar('chat:expulsado', { evento: 'e1' });
    expect(on.expulsado).toHaveBeenCalled();

    conexion.cerrar();
    expect(socket.emitidos.at(-1)).toEqual(['chat:salir', { eventoId: 'e1' }]);
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('si el servidor rechaza la entrada en la sala (403) se trata como expulsión', () => {
    const on: ManejadoresChat = { mensaje: vi.fn(), borrado: vi.fn(), soloLectura: vi.fn(), expulsado: vi.fn(), conexion: vi.fn() };
    servicio.conectar('e1', on);
    socket.disparar('connect');
    (socket.emitidos[0][2] as (r: unknown) => void)({ ok: false, status: 403 });
    expect(on.expulsado).toHaveBeenCalled();
  });
});
