// Límite de frecuencia en memoria con ventana deslizante (por usuario, por IP...).
// Lo usan la geocodificación y el chat. Al vivir en memoria, cada proceso lleva su propia cuenta:
// suficiente para una sola instancia del backend; con varias habría que moverlo a Redis.
const ErrorApi = require('./ErrorApi');

// A partir de este número de claves se purgan las que ya no tienen peticiones recientes.
const MAX_CLAVES_ANTES_DE_PURGAR = 5000;

class Limitador {
  constructor({ maximo, ventanaMs }) {
    if (!Number.isInteger(maximo) || maximo < 1) throw new Error('maximo debe ser un entero positivo');
    if (!Number.isFinite(ventanaMs) || ventanaMs <= 0) throw new Error('ventanaMs debe ser positivo');
    this.maximo = maximo;
    this.ventanaMs = ventanaMs;
    this.registros = new Map();
  }

  // Registra un intento para la clave. Devuelve si se permite y, si no, cuánto falta para poder repetir.
  consumir(clave, ahora = Date.now()) {
    const desde = ahora - this.ventanaMs;
    const marcas = (this.registros.get(clave) ?? []).filter((t) => t > desde);

    if (marcas.length >= this.maximo) {
      this.registros.set(clave, marcas);
      return { permitido: false, reintentarEnMs: marcas[0] + this.ventanaMs - ahora };
    }

    marcas.push(ahora);
    this.registros.set(clave, marcas);
    if (this.registros.size > MAX_CLAVES_ANTES_DE_PURGAR) this.purgar(ahora);
    return { permitido: true, reintentarEnMs: 0 };
  }

  purgar(ahora = Date.now()) {
    const desde = ahora - this.ventanaMs;
    for (const [clave, marcas] of this.registros) {
      if (!marcas.some((t) => t > desde)) this.registros.delete(clave);
    }
  }

  reiniciar() {
    this.registros.clear();
  }
}

// Lanza un 429 con la cabecera Retry-After (en segundos) si la clave ha superado el límite.
function comprobarLimite(limitador, clave, res, mensaje) {
  const { permitido, reintentarEnMs } = limitador.consumir(clave);
  if (permitido) return;
  const segundos = Math.max(1, Math.ceil(reintentarEnMs / 1000));
  if (res) res.set('Retry-After', String(segundos));
  throw new ErrorApi(429, `${mensaje} Vuelve a intentarlo en ${segundos} s.`);
}

module.exports = { Limitador, comprobarLimite };
