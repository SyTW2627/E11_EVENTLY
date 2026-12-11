// Set de iconos propio de Evently (diseño original del equipo, sin librerías externas).
// Reglas del set: rejilla de 24×24, trazo de 2 px (1.75 en tamaños grandes), extremos y uniones
// redondeados, sin relleno y color heredado del texto (stroke: currentColor).
// Cada icono es una lista de trazados SVG (atributo d). Los círculos se escriben con arcos
// para que todo el set use un único tipo de elemento.

const circulo = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const ICONOS = {
  // ---------- Deportes ----------
  futbol: [
    circulo(12, 12, 9),
    'M12 8.6l3.2 2.3-1.2 3.8h-4l-1.2-3.8z',
    'M12 8.6V3.2M15.2 10.9l5.2-1.6M14 14.7l3.2 4.4M10 14.7l-3.2 4.4M8.8 10.9l-5.2-1.6',
  ],
  'futbol-sala': [
    'M3 19V5.5h18V19',
    'M3 9.5h18M7.5 5.5v4M12 5.5v4M16.5 5.5v4',
    circulo(12, 15.5, 3.5),
  ],
  padel: [
    'M11 2.5c3.6 0 6 2.6 6 6.1 0 3.2-1.8 5.4-3.8 6.4V17h-4.4v-2C6.8 14 5 11.8 5 8.6c0-3.5 2.4-6.1 6-6.1z',
    'M9.8 17v3a1.2 1.2 0 0 0 2.4 0v-3',
    'M9 7h.01M13 7h.01M11 9.3h.01M9 11.6h.01M13 11.6h.01',
    circulo(19, 18.5, 2),
  ],
  tenis: [
    circulo(12, 12, 9),
    'M5.6 5.6a9 9 0 0 1 0 12.8',
    'M18.4 5.6a9 9 0 0 0 0 12.8',
  ],
  'voley-playa': [
    circulo(12, 12, 9),
    'M12 12c0-3.6 1.6-6.6 4.3-8',
    'M12 12c3.1 1.8 4.9 4.6 5 7.6',
    'M12 12c-3.1 1.8-6.3 2-9 .8',
  ],
  baloncesto: [
    circulo(12, 12, 9),
    'M12 3v18M3 12h18',
    'M5.8 5.5c2 1.8 3.2 4 3.2 6.5s-1.2 4.7-3.2 6.5',
    'M18.2 5.5c-2 1.8-3.2 4-3.2 6.5s1.2 4.7 3.2 6.5',
  ],
  running: [
    circulo(15, 4.5, 2),
    'M14 8.2l-3 4.8',
    'M11 13l3.5 2.6-1 5.4',
    'M11 13l-2.4 3.4H4',
    'M13.6 9l3 2.8 3-.8',
    'M13.6 9L9.6 10l-2 -1.6',
  ],
  ciclismo: [
    circulo(5.5, 16.5, 3.5),
    circulo(18.5, 16.5, 3.5),
    'M5.5 16.5l4-7.5 3 7.5h-7',
    'M9.5 9h6.5l2.5 7.5',
    'M12.5 16.5l3.5-7.5',
    'M8 6.5h3.5M15 6l1 3',
  ],
  natacion: [
    circulo(17, 6.5, 2),
    'M4 12l4.5-3.5 3 2.5 3.5-2',
    'M2.5 16c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0',
    'M2.5 20c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0',
  ],
  deporte: [
    'M8 4h8v5a4 4 0 0 1-8 0z',
    'M8 6H5.5a2.5 2.5 0 0 0 2.6 3.4M16 6h2.5a2.5 2.5 0 0 1-2.6 3.4',
    'M12 13v4M8.5 20.5h7M10 17h4v3.5h-4z',
  ],

  // ---------- Datos de un evento ----------
  ubicacion: ['M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z', circulo(12, 9.5, 2.5)],
  mapa: ['M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z', 'M9 4v13.5M15 6.5V20'],
  lista: ['M9 6h11M9 12h11M9 18h11', 'M4.5 6h.01M4.5 12h.01M4.5 18h.01'],
  ruta: ['M3.5 11L20.5 3.5 13 20.5l-2-7.5z'],
  'enlace-externo': ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4'],
  calendario: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M3 10h18M8 3v4M16 3v4'],
  reloj: [circulo(12, 12, 9), 'M12 7v5l3.2 2'],
  personas: [
    circulo(9, 8, 3.5),
    'M2.5 20a6.5 6.5 0 0 1 13 0',
    'M15.5 4.6a3.5 3.5 0 0 1 0 6.8',
    'M18 14.3a6.5 6.5 0 0 1 3.5 5.7',
  ],
  nivel: ['M5 20v-4M12 20v-8.5M19 20V5'],
  organizador: ['M5 21V4', 'M5 4h12l-2.5 4.5L17 13H5'],
  'plaza-libre': [circulo(10, 8, 3.5), 'M3.5 20a6.5 6.5 0 0 1 13 0', 'M19 8v6M16 11h6'],
  completo: [circulo(12, 12, 9), 'M7.5 12h9'],
  tablon: ['M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z'],

  // ---------- Acciones ----------
  buscar: [circulo(11, 11, 7), 'M16.2 16.2L21 21'],
  filtro: ['M3.5 5h17l-6.5 8v5.5l-4 2V13z'],
  usuario: [circulo(12, 8, 4), 'M4 21a8 8 0 0 1 16 0'],
  ajustes: ['M4 7h9M17 7h3', circulo(15, 7, 2), 'M4 17h3M11 17h9', circulo(9, 17, 2)],
  editar: ['M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z', 'M13.5 6.5l4 4'],
  eliminar: ['M4 7h16M10 3.5h4', 'M6 7l1 12.5A1.6 1.6 0 0 0 8.6 21h6.8a1.6 1.6 0 0 0 1.6-1.5L18 7', 'M10 11v6M14 11v6'],
  cancelar: [circulo(12, 12, 9), 'M5.6 5.6l12.8 12.8'],
  anadir: ['M12 5v14M5 12h14'],
  compartir: [
    circulo(18, 5.5, 2.5),
    circulo(6, 12, 2.5),
    circulo(18, 18.5, 2.5),
    'M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1',
  ],
  entrar: ['M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4', 'M9.5 8l4 4-4 4', 'M13.5 12H4'],
  salir: ['M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4', 'M15.5 8l4 4-4 4', 'M19.5 12H9'],
  menu: ['M4 7h16M4 12h16M4 17h16'],
  cerrar: ['M6 6l12 12M18 6L6 18'],
  'flecha-izquierda': ['M19 12H5', 'M11 6l-6 6 6 6'],
  'flecha-derecha': ['M5 12h14', 'M13 6l6 6-6 6'],
  'chevron-abajo': ['M6 9l6 6 6-6'],
  'chevron-arriba': ['M6 15l6-6 6 6'],
  'chevron-izquierda': ['M15 6l-6 6 6 6'],
  'chevron-derecha': ['M9 6l6 6-6 6'],
  hoy: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M3 10h18M8 3v4M16 3v4', circulo(12, 15, 2)],

  // ---------- Apariencia ----------
  sol: [circulo(12, 12, 4), 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'],
  luna: ['M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'],
  pantalla: ['M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5z', 'M8.5 20.5h7M12 17v3.5'],

  // ---------- Estados y avisos ----------
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  exito: [circulo(12, 12, 9), 'M8 12.3l2.8 2.8 5.2-5.6'],
  error: [circulo(12, 12, 9), 'M9 9l6 6M15 9l-6 6'],
  aviso: ['M10.3 4.2L2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z', 'M12 9.5v4M12 17h.01'],
  info: [circulo(12, 12, 9), 'M12 11v5M12 7.6h.01'],

  // ---------- Chat ----------
  chat: ['M5 4.5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-4.5 3.5v-3.5H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z', 'M7.5 9.5h9M7.5 13h6'],
  candado: ['M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5z', 'M8 10.5V7.5a4 4 0 0 1 8 0v3', 'M12 14.5v2'],
  enviar: ['M21 3L10 14', 'M21 3l-6.5 18-4.5-7-7-4.5z'],
} as const satisfies Record<string, readonly string[]>;

export type NombreIcono = keyof typeof ICONOS;

export const NOMBRES_ICONOS = Object.keys(ICONOS) as NombreIcono[];
