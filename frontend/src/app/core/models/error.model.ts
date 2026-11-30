// Error normalizado que el interceptor de errores entrega a los componentes.
export interface ErrorApp {
  status: number;
  mensaje: string;
  // Errores por campo que devuelve el backend: { campo: mensaje }
  detalles?: Record<string, string>;
}

export function esErrorApp(valor: unknown): valor is ErrorApp {
  return !!valor && typeof valor === 'object' && 'status' in valor && 'mensaje' in valor;
}

// Mensaje para mostrar a partir de cualquier error capturado en un subscribe.
export function mensajeDeError(error: unknown, porDefecto = 'Ha ocurrido un error inesperado.'): string {
  return esErrorApp(error) ? error.mensaje : porDefecto;
}
