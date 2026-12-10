const { Limitador, comprobarLimite } = require('../src/utils/limitador');
const ErrorApi = require('../src/utils/ErrorApi');

describe('Limitador de frecuencia', () => {
  test('permite hasta el máximo dentro de la ventana y después bloquea', () => {
    const limitador = new Limitador({ maximo: 3, ventanaMs: 60_000 });
    const t = 1_000_000;
    expect(limitador.consumir('ana', t).permitido).toBe(true);
    expect(limitador.consumir('ana', t + 1).permitido).toBe(true);
    expect(limitador.consumir('ana', t + 2).permitido).toBe(true);
    const bloqueado = limitador.consumir('ana', t + 3);
    expect(bloqueado.permitido).toBe(false);
    expect(bloqueado.reintentarEnMs).toBe(60_000 - 3);
  });

  test('la ventana es deslizante y cada clave cuenta por separado', () => {
    const limitador = new Limitador({ maximo: 1, ventanaMs: 1000 });
    expect(limitador.consumir('ana', 0).permitido).toBe(true);
    expect(limitador.consumir('luis', 10).permitido).toBe(true);
    expect(limitador.consumir('ana', 999).permitido).toBe(false);
    expect(limitador.consumir('ana', 1001).permitido).toBe(true);
  });

  test('purgar elimina las claves sin actividad reciente', () => {
    const limitador = new Limitador({ maximo: 1, ventanaMs: 1000 });
    limitador.consumir('ana', 0);
    limitador.purgar(5000);
    expect(limitador.registros.size).toBe(0);
  });

  test('rechaza configuraciones inválidas', () => {
    expect(() => new Limitador({ maximo: 0, ventanaMs: 1000 })).toThrow();
    expect(() => new Limitador({ maximo: 1, ventanaMs: 0 })).toThrow();
  });

  test('comprobarLimite lanza un 429 y fija Retry-After en segundos', () => {
    const limitador = new Limitador({ maximo: 1, ventanaMs: 10_000 });
    const res = { set: jest.fn() };
    comprobarLimite(limitador, 'ana', res, 'Demasiadas peticiones.');
    let error;
    try {
      comprobarLimite(limitador, 'ana', res, 'Demasiadas peticiones.');
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error.status).toBe(429);
    expect(error.message).toMatch(/^Demasiadas peticiones\. Vuelve a intentarlo en \d+ s\.$/);
    expect(res.set).toHaveBeenCalledWith('Retry-After', expect.stringMatching(/^\d+$/));
  });
});
