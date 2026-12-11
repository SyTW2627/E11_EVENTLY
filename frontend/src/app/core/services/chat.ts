import { Injectable, InjectionToken, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { io, ManagerOptions, Socket, SocketOptions } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { ApiService } from './api';
import { AuthService } from './auth';
import { MensajeChat, RespuestaMensajeCreado, RespuestaMensajes } from '../models/mensaje.model';

// Fábrica del socket; los tests la sustituyen por un socket simulado.
export type FabricaSocket = (url: string, opciones: Partial<ManagerOptions & SocketOptions>) => Socket;
export const FABRICA_SOCKET = new InjectionToken<FabricaSocket>('FABRICA_SOCKET', { factory: () => io });

export type EstadoConexion = 'conectando' | 'conectado' | 'reconectando';

export interface ManejadoresChat {
  mensaje: (mensaje: MensajeChat) => void;
  borrado: (id: string) => void;
  soloLectura: (motivo: string) => void;
  expulsado: () => void;
  // Cambios de conexión; «unido» indica que el servidor ha aceptado la entrada en la sala
  conexion: (estado: EstadoConexion, unido: boolean) => void;
}

export interface ConexionChat {
  cerrar: () => void;
}

// Chat de un evento: API REST (única vía de escritura) y suscripción en tiempo real con Socket.IO.
@Injectable({ providedIn: 'root' })
export class ChatService {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private fabrica = inject(FABRICA_SOCKET);

  listar(eventoId: string, antes?: string): Observable<RespuestaMensajes> {
    return this.api.get<RespuestaMensajes>(`events/${eventoId}/mensajes`, antes ? { antes } : undefined);
  }

  enviar(eventoId: string, texto: string): Observable<RespuestaMensajeCreado> {
    return this.api.post<RespuestaMensajeCreado>(`events/${eventoId}/mensajes`, { texto });
  }

  borrar(eventoId: string, mensajeId: string): Observable<unknown> {
    return this.api.delete(`events/${eventoId}/mensajes/${mensajeId}`);
  }

  // Abre la conexión en tiempo real y se une a la sala del evento (también tras cada reconexión).
  // Socket.IO prueba WebSocket y, si no puede, usa long-polling; reintenta solo si se corta.
  conectar(eventoId: string, on: ManejadoresChat): ConexionChat {
    const socket = this.fabrica(this.origenSocket(), {
      path: '/socket.io',
      auth: (cb) => cb({ token: this.auth.getToken() ?? '' }),
      reconnectionDelayMax: 10_000,
    });

    socket.on('connect', () => {
      on.conexion('conectado', false);
      socket.emit('chat:unirse', { eventoId }, (r: { ok: boolean; status?: number }) => {
        if (r?.ok) on.conexion('conectado', true);
        else if (r?.status === 403) on.expulsado();
      });
    });
    socket.on('disconnect', () => on.conexion('reconectando', false));
    socket.on('connect_error', () => on.conexion('reconectando', false));
    socket.on('chat:mensaje', (m: MensajeChat) => m.evento === eventoId && on.mensaje(m));
    socket.on('chat:borrado', (b: { _id: string; evento: string }) => b.evento === eventoId && on.borrado(b._id));
    socket.on('chat:estado', (e: { evento: string; soloLectura: boolean; motivoSoloLectura?: string }) => {
      if (e.evento === eventoId && e.soloLectura) on.soloLectura(e.motivoSoloLectura ?? 'El chat es de solo lectura.');
    });
    socket.on('chat:expulsado', (e: { evento: string }) => e.evento === eventoId && on.expulsado());

    on.conexion('conectando', false);
    return {
      cerrar: () => {
        socket.emit('chat:salir', { eventoId });
        socket.removeAllListeners();
        socket.disconnect();
      },
    };
  }

  // Mismo origen que la API: relativo en desarrollo (proxy de Angular) o la URL completa si apiUrl lo es
  private origenSocket(): string {
    try {
      return new URL(environment.apiUrl, window.location.origin).origin;
    } catch {
      return window.location.origin;
    }
  }
}
