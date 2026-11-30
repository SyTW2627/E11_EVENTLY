import { Evento } from '../models';
import { estadoEvento, estaInscrito, esOrganizador, plazasLibres, porcentajeOcupacion } from './evento.utils';

const manana = new Date(Date.now() + 86_400_000).toISOString();
const pasadoManana = new Date(Date.now() + 2 * 86_400_000).toISOString();

function evento(cambios: Partial<Evento> = {}): Evento {
  return {
    _id: 'e1',
    titulo: 'Pachanga',
    disciplina: 'futbol',
    nivel: 'todos',
    ubicacion: { instalacion: 'Pabellón', zona: 'La Laguna' },
    fechaInicio: manana,
    fechaFin: pasadoManana,
    aforoMin: 2,
    aforoMax: 3,
    organizador: { _id: 'org', nombre: 'Org' },
    estado: 'activo',
    inscritos: [{ usuario: { _id: 'org', nombre: 'Org' }, fechaInscripcion: manana }],
    plazasLibres: 2,
    completo: false,
    finalizado: false,
    ...cambios,
  };
}

describe('evento.utils', () => {
  it('calcula el estado: abierto, completo, finalizado y cancelado', () => {
    expect(estadoEvento(evento())).toBe('abierto');
    expect(estadoEvento(evento({ plazasLibres: 0 }))).toBe('completo');
    expect(estadoEvento(evento({ finalizado: true, plazasLibres: 0 }))).toBe('finalizado');
    expect(estadoEvento(evento({ estado: 'cancelado', finalizado: true }))).toBe('cancelado');
  });

  it('el organizador cuenta como inscrito y ocupa plaza', () => {
    const e = evento();
    expect(esOrganizador(e, 'org')).toBe(true);
    expect(estaInscrito(e, 'org')).toBe(true);
    expect(estaInscrito(e, 'otro')).toBe(false);
    expect(plazasLibres(e)).toBe(2);
    expect(porcentajeOcupacion(e)).toBe(33);
  });

  it('sin usuario nunca es organizador ni está inscrito', () => {
    expect(esOrganizador(evento(), null)).toBe(false);
    expect(estaInscrito(evento(), undefined)).toBe(false);
  });
});
