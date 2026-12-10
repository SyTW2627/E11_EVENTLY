# Funciones extra: mapa, calendario y chat

Diseño de las tres funciones nuevas de Evently. Cada una se desarrolla en su propia rama desde `develop`
(`feature/mapa-eventos`, `feature/calendario-perfil` y `feature/chat-evento`) y llega con su propio PR.

## 0. Punto de partida

- **Evento** (`backend/src/models/Evento.js`, colección `eventos`): `titulo`, `descripcion`, `disciplina`,
  `nivel`, `ubicacion { instalacion, zona }`, `fechaInicio`/`fechaFin` (UTC), `aforoMin`/`aforoMax`,
  `organizador`, `estado` (`activo` | `cancelado`), `inscritos [{ usuario, fechaInscripcion }]` y
  `comentarios` (sin uso en la interfaz). Virtuales: `plazasLibres`, `completo`, `finalizado`.
- **Inscripción**: no hay colección propia; vive en `Evento.inscritos`. El organizador queda inscrito al
  publicar y no puede darse de baja.
- **Usuario** (`usuarios`): `nombre`, `email`, `nivel`, `preferencias { disciplinas, zona }`.
- **API**: prefijo `/api`, rutas en inglés para el recurso (`/events`, `/users/me`) y errores
  `{ mensaje, detalles? }` con `ErrorApi`. Los endpoints nuevos siguen esa convención: por eso el chat
  cuelga de `/api/events/:id/mensajes` (no de `/api/eventos/...`).
- **Frontend**: Angular 21 con componentes standalone, signals y rutas *lazy*. Ficha en
  `features/events/event-detail`, tablón en `pages/event-board`, formulario en
  `features/events/event-publish` y perfil en `features/user/profile`. Iconos propios con `<app-icon>`,
  tokens en `styles/tokens.css` (claro) y `styles/tema-oscuro.scss` (oscuro).

## 1. Mapa con la geolocalización de los eventos

### Modelo de datos

`ubicacion.coordenadas` es un **GeoJSON Point** opcional: `{ type: 'Point', coordinates: [lng, lat] }`
con índice `2dsphere`.

- Por qué GeoJSON y no `lat`/`lng` sueltos: es el formato nativo de MongoDB para consultas geográficas
  (`$near`, `$geoWithin`), así que el día que haga falta «eventos a menos de 5 km» basta con una consulta,
  sin migrar datos. El índice `2dsphere` (versión 2+) es disperso: los eventos sin coordenadas no entran en
  él y no fallan.
- Validación en el esquema: exactamente dos números finitos, longitud en [-180, 180] y latitud en
  [-90, 90]. Para quitar la ubicación al editar se envía `coordenadas: null`.
- Eventos antiguos sin coordenadas: siguen siendo válidos. El mapa del tablón los ignora y la ficha
  muestra solo la dirección.
- Migración opcional: `npm run migrar:coordenadas` (backend) geocodifica con Nominatim los eventos sin
  coordenadas (1 petición/segundo, modo `--simular` para ver qué haría sin escribir).

### Geocodificación

`GET /api/geocode?q=texto` (requiere sesión) consulta Nominatim **desde el backend**:

- Una sola cola global de 1 petición/segundo hacia Nominatim (su política de uso) y límite por usuario
  (30 búsquedas/minuto → 429 con `Retry-After`).
- `User-Agent` propio configurable (`NOMINATIM_USER_AGENT`), `accept-language=es`, resultados limitados a
  España y priorizando Canarias (`viewbox`).
- Caché en memoria de 24 h por consulta normalizada (también se cachean los «sin resultados»).
- Respuesta: `{ resultados: [{ nombre, lat, lng }] }`. Si Nominatim falla o tarda: 502/504 con un mensaje
  claro; el formulario sigue funcionando y el pin se coloca a mano.

En el formulario, la búsqueda usa *debounce* (700 ms y mínimo 3 caracteres) y además el navegador
guarda en caché las consultas ya hechas. El minimapa permite **hacer clic** para colocar el pin o
**arrastrarlo**; para teclado hay campos de latitud y longitud.

### Interfaz

- `<app-mapa>` (`shared/components/mapa`): envoltorio de Leaflet con teselas de OpenStreetMap
  (atribución visible), iconos SVG propios por deporte (`L.divIcon`, sin el icono por defecto de Leaflet),
  agrupación con `leaflet.markercluster`, reencuadre a los resultados y centro por defecto en Tenerife.
- Ficha: mapa con el marcador y botón **Cómo llegar** (Google Maps con las coordenadas como destino) más
  «Ver en OpenStreetMap», ambos en pestaña nueva con `rel="noopener noreferrer"`.
- Tablón: alternancia **Lista / Mapa** sincronizada con la URL (`?vista=mapa`). El mapa usa los mismos
  filtros que la lista y carga hasta 200 resultados. Popup con título, fecha, plazas libres y enlace.
- Accesibilidad: la lista sigue siendo el acceso principal; el mapa tiene `role="region"` y
  `aria-label`, controles de zoom con teclado y, debajo, el texto alternativo (dirección o resumen de
  los eventos que no tienen ubicación).
- Seed: coordenadas reales de instalaciones deportivas de Tenerife.

## 2. Calendario mensual en el perfil

### Datos

`GET /api/users/me/calendario?mes=YYYY-MM` (requiere sesión) devuelve los eventos **no cancelados** que
el usuario organiza o en los que está inscrito y que empiezan dentro de la cuadrícula visible (del lunes
anterior al día 1 al domingo posterior al último día), con un día de margen por cada lado para cubrir
cualquier zona horaria. Cada evento llega en formato ligero con su `rol` (`organizador` | `inscrito`).
Es más eficiente que pedir `/me/eventos` y `/me/inscripciones` completos (sin límite de fechas y con
los inscritos poblados).

### Fechas

La lógica vive en funciones puras (`core/utils/calendario.utils.ts`), probadas con Vitest:

- Semana de lunes a domingo; se calculan los días de relleno del mes anterior y del siguiente.
- Los días se generan con `new Date(año, mes, día + n)` (hora local), nunca sumando 24 h en
  milisegundos, para que el cambio de hora (Atlantic/Canary: último domingo de marzo y de octubre) no
  desplace ni duplique días.
- Cada evento se asigna al día **local** de su `fechaInicio`, igual que en la ficha (`DatePipe`), para
  que un partido a las 00:30 no aparezca en el día anterior por estar guardado en UTC.

### Interfaz

`<app-calendar>` (componente propio, sin librerías) dentro de la sección «Mi calendario» del perfil:
cabecera con mes y año, botones «Mes anterior», «Hoy» y «Mes siguiente»; cuadrícula `role="grid"`
con `gridcell` por día, foco itinerante y flechas (±1 día, ±1 semana), Inicio/Fin y RePág/AvPág;
hasta 2 eventos por día y «+N más»; organizador con relleno e icono de bandera, inscrito con borde
e icono de check (leyenda visible). Enter o clic abre el detalle del día (hora, lugar, rol y enlace a
la ficha). En móvil la cuadrícula se compacta a puntos y el detalle queda debajo.

## 3. Chat en la ficha del evento

### Modelo

Colección `mensajes` (`Mensaje`): `evento`, `autor`, `texto` (1-500 caracteres), `createdAt`,
`borrado` (borrado lógico), `borradoPor`. Índice `{ evento: 1, _id: -1 }` (el `_id` es creciente
en el tiempo y sirve de cursor estable aunque dos mensajes compartan milisegundo).

### Permisos (los impone el backend)

| Situación | Leer | Escribir | Borrar |
| --- | --- | --- | --- |
| Sin sesión | 401 | 401 | 401 |
| Con sesión, no inscrito (o dado de baja) | 403 | 403 | 403 |
| Inscrito | sí | sí | sus mensajes |
| Organizador | sí | sí | cualquiera |
| Evento cancelado o finalizado | sí | 409 (solo lectura) | se permite moderar |

### Endpoints

- `GET /api/events/:id/mensajes?antes=<idMensaje>&limite=20`: más recientes primero, cursor hacia
  atrás. Respuesta `{ mensajes, hayMas, cursor, soloLectura, rol }`.
- `POST /api/events/:id/mensajes` `{ texto }`: 201 con el mensaje. Texto saneado (sin caracteres de
  control ni de formato bidireccional, saltos de línea normalizados), máximo 500 caracteres y
  10 mensajes/minuto por usuario (429 con `Retry-After`).
- `DELETE /api/events/:id/mensajes/:mensajeId`: borrado lógico; el texto deja de enviarse y se muestra
  «Mensaje eliminado».

El texto se guarda tal cual lo escribe el usuario (tras sanearlo) y **nunca** se interpreta como HTML:
el frontend lo pinta con interpolación de Angular, que lo escapa.

### Tiempo real

Socket.IO sobre el mismo servidor HTTP de Express:

- El cliente se conecta con el JWT en `auth.token`; un token inválido rechaza la conexión.
- Evento `chat:unirse` `{ eventoId }`: el servidor comprueba que es participante y lo une a la sala
  `evento:<id>`. Al darse de baja se le saca de la sala.
- El servidor emite `chat:mensaje` y `chat:borrado` a la sala tras cada POST/DELETE de la API REST
  (la API es la única vía de escritura, así que permisos y validaciones están en un solo sitio).
- CORS de Socket.IO igual que el de la API (`CORS_ORIGINS`). En desarrollo, el proxy de Angular reenvía
  `/socket.io` con WebSocket.
- Degradación: Socket.IO cae a *long-polling* si no hay WebSocket; si tampoco conecta, el componente
  consulta la API cada 5 s y muestra «Reconectando…». La pantalla nunca se rompe.

### Interfaz

`<app-chat-evento>` en la ficha: `role="log"` con `aria-live="polite"`, burbujas con nombre, hora e
insignia de organizador, estilo propio para los mensajes del usuario, «Cargar mensajes anteriores»
(conservando la posición de lectura), autoscroll solo si el usuario ya estaba abajo, contador de
caracteres, Enter envía y Mayús+Enter salta de línea, botón deshabilitado mientras envía, y estados
vacío, error, solo lectura y bloqueado («Inscríbete para participar en el chat»).

Fuera de alcance: adjuntos, emojis/reacciones, mensajes privados y notificaciones push.

## 4. Archivos compartidos entre ramas

Las tres ramas salen de `develop` y algunas tocan los mismos archivos. Para que los PR se fusionen sin
conflictos, cada rama añade su parte en un sitio distinto:

| Archivo | Mapa | Calendario | Chat |
| --- | --- | --- | --- |
| `shared/icons/iconos.ts` | iconos tras `ubicacion` | iconos tras `chevron-arriba` | iconos al final |
| `event-detail.*` | bloque «Dónde» | — | sección tras participantes |
| `README.md` | fila `/geocode` y notas de OSM | fila `/users/me/calendario` | filas de mensajes y notas de Socket.IO |
| `docs/guia-de-estilos.md` | §5.4 | §2.6 | §8 |
| `backend/src/utils/limitador.js` | idéntico (mismo commit) | — | idéntico (mismo commit) |
| `frontend/package.json` | `leaflet` | — | `socket.io-client` |
