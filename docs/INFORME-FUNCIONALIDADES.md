# Evently · Informe de funcionalidades y guía de pruebas

Grupo E11 · Sistemas y Tecnologías Web (ULL) · Estado de la rama `develop` a 11 de diciembre de 2026 (commit `52e6679`).

Este documento describe todo lo que hace la aplicación web y explica cómo comprobarlo paso a paso. Cada funcionalidad se ha revisado en el código y se ha probado con la aplicación levantada y los datos de demostración recién cargados. Las capturas están en [`docs/capturas/informe/`](capturas/informe/).

## Índice

1. [Resumen](#1-resumen)
2. [Cómo arrancar la aplicación para probarla](#2-cómo-arrancar-la-aplicación-para-probarla)
3. [Usuarios y datos de demostración](#3-usuarios-y-datos-de-demostración)
4. [Catálogo de funcionalidades](#4-catálogo-de-funcionalidades)
5. [Flujos de prueba de principio a fin](#5-flujos-de-prueba-de-principio-a-fin)
6. [Referencia de la API](#6-referencia-de-la-api)
7. [Pruebas automáticas](#7-pruebas-automáticas)
8. [Limitaciones conocidas y mejoras futuras](#8-limitaciones-conocidas-y-mejoras-futuras)

---

## 1. Resumen

**Evently** es una plataforma para organizar y encontrar partidos deportivos amateur en Tenerife (fútbol, fútbol sala, pádel, vóley playa y baloncesto). Cualquiera puede consultar el tablón de eventos. Con una cuenta, además, se puede:

- apuntarse a un evento o darse de baja, con control de plazas;
- publicar, editar y cancelar eventos propios, situándolos en un mapa;
- consultar en el perfil los eventos propios y un calendario mensual;
- hablar con el resto de participantes en un chat en tiempo real dentro de cada evento.

### Stack

| Capa | Tecnología |
| --- | --- |
| Base de datos | **MongoDB 7** (Docker), con usuario de aplicación de permisos mínimos |
| Backend | **Node.js 24**, **Express 5**, **Mongoose 9**, `jsonwebtoken` (JWT), `bcryptjs`, `cors`, `dotenv`, **Socket.IO 4** |
| Frontend | **Angular 21** (componentes *standalone*, *signals*, carga diferida de rutas), **Tailwind CSS 3** junto con un sistema de diseño propio en SCSS, **Leaflet** + `leaflet.markercluster` (mapas de OpenStreetMap), `socket.io-client` |
| Geocodificación | **Nominatim** (OpenStreetMap), siempre a través del backend |
| Pruebas | **Vitest** (frontend), **Jest + Supertest** (backend, con `mongodb-memory-server` para el chat), **Playwright** + **axe-core** (extremo a extremo y accesibilidad) |
| CI | **GitHub Actions** con cobertura en **Codecov** |

### Arquitectura en pocas líneas

- **Cliente.** El frontend es una SPA de Angular que habla con la API REST bajo `/api`. En desarrollo, el servidor de Angular (puerto 4200) reenvía `/api` y `/socket.io` al backend (puerto 3000) mediante `frontend/proxy.conf.json`, así que no hace falta CORS.
- **Backend.** Sigue la estructura rutas → controladores → servicios → modelos de Mongoose. Todos los errores salen por un gestor común con la forma `{ mensaje, detalles? }`.
- **Sesión.** Es un JWT que el frontend guarda en `localStorage` y envía en la cabecera `Authorization: Bearer …`.
- **Chat.** Usa Socket.IO sobre el mismo servidor HTTP que la API. Solo se escribe por la API REST; el servidor reenvía los cambios a la sala del evento.

---

## 2. Cómo arrancar la aplicación para probarla

### Requisitos

- Node.js 24 LTS (con npm).
- Docker y Docker Compose (Docker Desktop en macOS y Windows).
- Conexión a Internet para las teselas del mapa y el buscador de direcciones. Sin ella, todo lo demás funciona.

### Instalación y arranque

Desde la raíz del repositorio:

```bash
# 1. Variables de entorno (un único .env en la raíz, lo leen Docker y el backend)
cp .env.example .env
#    Cambia MONGO_ROOT_PASSWORD y MONGO_APP_PASSWORD, y pon la misma contraseña de aplicación en MONGO_URI.

# 2. Base de datos
docker compose up -d

# 3. Backend (terminal 1)
cd backend
npm install
npm run seed        # datos de demostración (ver apartado 3)
npm start           # o «npm run dev» para recarga automática
#    → [server] Servidor escuchando en el puerto 3000

# 4. Frontend (terminal 2)
cd frontend
npm install
npm start
```

### Variables de entorno principales

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `MONGO_URI` | — (obligatoria) | Conexión con el usuario de aplicación |
| `PORT` | `3000` | Puerto de la API |
| `JWT_SECRET` | secreto fijo de desarrollo | Firma de los tokens (obligatoria con `NODE_ENV=production`) |
| `JWT_EXPIRES_IN` | `24h` | Duración de la sesión |
| `CORS_ORIGINS` | `http://localhost:4200` | Orígenes permitidos para la API y Socket.IO |
| `SEED_PASSWORD` | `evently-demo` | Contraseña de los usuarios de demostración |
| `NOMINATIM_URL` / `NOMINATIM_USER_AGENT` | servidor público de OSM | Servicio de geocodificación |

Una variable definida en la línea de comandos tiene prioridad sobre el `.env`. Varias recetas de este documento lo aprovechan, por ejemplo `JWT_EXPIRES_IN=1m npm start`.

### URLs

| Qué | URL |
| --- | --- |
| Aplicación web | <http://localhost:4200> |
| API | <http://localhost:3000/api> (comprobación de estado: <http://localhost:3000/api/ping>) |

> **Para probar con dos usuarios a la vez** (chat, aforo): la sesión se guarda en el `localStorage` del navegador, así que dos pestañas normales comparten usuario. Usa una ventana normal y otra de incógnito, o dos navegadores distintos.

---

## 3. Usuarios y datos de demostración

`npm run seed` (en `backend/`) es **idempotente**: borra los datos de demostración anteriores (usuarios `@demo.evently.test`, sus eventos y los mensajes de sus chats) y los vuelve a crear. Ejecútalo antes de cada sesión de pruebas para partir siempre del mismo estado. `npm run seed:limpiar` solo borra. Los usuarios que registres a mano no se tocan.

### Cuentas

Todas tienen la contraseña **`evently-demo`**.

| Usuario | Email | Nivel | Deportes / zona | Organiza | Apuntado a |
| --- | --- | --- | --- | --- | --- |
| Lucía Ortega | `lucia@demo.evently.test` | Intermedio | Pádel, vóley playa · La Laguna | Pádel dobles, Vóley playa, Baloncesto en el Santiago Martín | Torneo relámpago, Baloncesto en el campus |
| Iván Suárez | `ivan@demo.evently.test` | Avanzado | Fútbol, fútbol sala · Santa Cruz | Pachanga de fútbol 7, Torneo relámpago | Pádel dobles, Fútbol sala de los jueves, Baloncesto en el campus, Baloncesto en el Santiago Martín |
| Marta Díaz | `marta@demo.evently.test` | Principiante | Baloncesto · La Laguna | Baloncesto 3x3, Baloncesto en el campus | Pachanga, Pádel dobles, Vóley playa, Pádel madrugador |
| Carlos Rivero | `carlos@demo.evently.test` | Intermedio | Fútbol, pádel · Puerto de la Cruz | Fútbol sala de los jueves, Pádel madrugador | Pachanga, Pádel dobles, Torneo relámpago, Baloncesto en el campus |

Los cuatro participan en muchos eventos. Para ver la aplicación como alguien que no participa en nada (por ejemplo, para ver un evento completo desde fuera), registra una cuenta nueva desde `/registro`.

### Eventos

Las fechas se calculan respecto al momento de ejecutar el seed. En la ocupación cuenta también el organizador, que siempre ocupa una plaza.

| Evento | Organiza | Cuándo | Ocupación | Para qué sirve en las pruebas |
| --- | --- | --- | --- | --- |
| Pádel madrugador (Tacoronte) | Carlos | Mañana, 08:00 | 2/4 | **Aforo**: dos altas lo llenan, pasando por «¡Última plaza!» |
| Pachanga de fútbol 7 en La Manzanilla | Iván | +2 días, 19:00 | 3/14 | Chat con 3 mensajes. Sirve para convertirlo en **evento finalizado** (receta en 4.21) |
| Pádel dobles nivel medio | Lucía | +3 días, 18:00 | **4/4 (completo)** | **Evento completo** y **chat** con 6 mensajes, uno de ellos borrado |
| Baloncesto 3x3 para principiantes | Marta | +4 días, 11:00 | 1/9 | Evento con solo el organizador inscrito |
| Vóley playa al atardecer (San Andrés) | Lucía | +5 días, 17:00 | 2/8 | Evento abierto con plazas |
| Fútbol sala de los jueves (Santa Cruz) | Carlos | +6 días, 20:00 | 2/10 | Nivel avanzado, para el filtro de nivel |
| Baloncesto en el Santiago Martín | Lucía | +7 días, 19:00 | 2/10 | **Sin coordenadas**: no aparece en el mapa |
| Torneo relámpago de fútbol sala (Puerto de la Cruz) | Iván | +9 días, 10:00 | 3/20 | Evento largo (4 h) |
| Baloncesto en el campus | Marta | +12 días, 18:00 | 4/12 | Nivel «Todos los niveles» |

El seed **no** crea eventos pasados ni cancelados, porque solo se pueden publicar eventos futuros. Para probarlos:

- **Evento cancelado**: cancélalo desde la propia aplicación (4.12).
- **Evento finalizado**: hay que mover uno al pasado directamente en MongoDB (receta en 4.21).

---

## 4. Catálogo de funcionalidades

Cada ficha indica:

- qué hace la funcionalidad y quién puede usarla;
- cómo probarla paso a paso y el resultado esperado;
- los casos límite que conviene probar;
- los endpoints de la API que usa;
- una captura.

Roles:

- **Invitado**: sin sesión.
- **Usuario**: con sesión.
- **Organizador**: quien publicó el evento.
- **Inscrito**: apuntado a un evento sin ser su organizador.

### 4.1 Registro

**Qué hace.** Crea una cuenta con nombre, email y contraseña, inicia la sesión automáticamente y lleva a una pantalla de bienvenida.

**Quién.** Invitado.

**Cómo probarlo.**
1. Abre <http://localhost:4200/registro> (o «Regístrate» en la cabecera).
2. Escribe nombre `Ana Prueba`, un email que no exista (`ana@example.com`), contraseña `secreto1` y repítela.
3. Pulsa **Registrarme gratis**.

**Resultado esperado.** Aparece el aviso «Cuenta creada. ¡Bienvenido a Evently!» y la aplicación lleva a `/onboarding` («¡Bienvenido a Evently!»), con tres pasos y dos botones:

- **Configurar mi perfil**, que lleva a `/perfil`;
- **Ir directamente al tablón**.

La cabecera muestra las iniciales (`AP`), «Publicar evento» y «Salir».

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| Nombre de 1 carácter, email `ana@`, contraseña `123` y confirmación distinta | Mensajes bajo cada campo: «El nombre debe tener al menos 2 caracteres.», «El formato del email no es válido.», «Debe tener al menos 6 caracteres.», «Las contraseñas no coinciden.» |
| Email ya registrado (`lucia@demo.evently.test`) | Aviso «Ya existe un usuario registrado con ese email» (409) |
| Entrar en `/registro` con sesión abierta | Redirige al tablón |

**API.** `POST /api/auth/register`

| ![Validación del registro](capturas/informe/02-registro-validacion.png) | ![Email duplicado](capturas/informe/03-registro-email-duplicado.png) |
| --- | --- |

![Bienvenida tras el registro](capturas/informe/04-onboarding.png)

### 4.2 Inicio y cierre de sesión

**Qué hace.** Inicia sesión con email y contraseña. Al entrar se vuelve a la página que se quería visitar. «Salir» cierra la sesión.

**Quién.** Invitado (inicio) y usuario (cierre).

**Cómo probarlo.**
1. Abre <http://localhost:4200/login>.
2. Escribe `lucia@demo.evently.test` / `evently-demo` y pulsa **Entrar a mi cuenta**.
3. Para cerrar la sesión, pulsa **Salir** en la cabecera (en el móvil está en el menú).

**Resultado esperado.**

- Al entrar se muestra el aviso «¡Hola de nuevo, Lucía Ortega!» y se va al tablón, o a la página indicada en `?redirect=`. Por ejemplo, `/login?redirect=%2Fperfil` lleva al perfil.
- La sesión se mantiene al recargar.
- Al salir se vuelve a `/login` y la cabecera muestra «Iniciar sesión» y «Regístrate».

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| Contraseña incorrecta | Aviso «Credenciales incorrectas» (401), sin cerrar ninguna sesión |
| Email con formato inválido o campos vacíos | «El formato del email no es válido.» / «La contraseña es obligatoria.» |
| Entrar en `/login` con sesión abierta | Redirige al tablón |

**API.** `POST /api/auth/login`

![Login con credenciales incorrectas](capturas/informe/06-login-error.png)

### 4.3 Rutas protegidas

**Qué hace.** Las páginas que necesitan sesión llevan al login si no la hay y recuerdan a dónde se quería ir.

**Quién.** Invitado.

| Rutas públicas | Rutas con sesión | Solo para invitados |
| --- | --- | --- |
| `/eventos`, `/eventos/:id`, la página 404 | `/eventos/nuevo`, `/eventos/:id/editar`, `/perfil`, `/onboarding` | `/login`, `/registro` |

**Cómo probarlo.**
1. Sin sesión, abre <http://localhost:4200/perfil>. La aplicación lleva a `/login?redirect=/perfil`.
2. Inicia sesión: vuelves al perfil.
3. Repite con `/eventos/nuevo`.
4. En el tablón, como invitado, pulsa **Apuntarme** en cualquier tarjeta. Aparece el aviso «Inicia sesión para apuntarte a un evento.» y se abre `/login?redirect=/eventos/<id>`. Tras entrar, vuelves a la ficha de ese evento.

**Casos límite.** Las rutas antiguas `/tablon` y `/publicar` redirigen a `/eventos` y `/eventos/nuevo`.

**API.** No llama a la API: lo resuelven los *guards* de Angular. Si se llama a la API sin token, responde 401 «Acceso denegado. Se requiere token de autenticación.».

![Ruta protegida: login con redirect](capturas/informe/05-ruta-protegida-login.png)

### 4.4 Sesión caducada

**Qué hace.** Cuando la sesión caduca o el servidor deja de aceptarla, la aplicación cierra la sesión y lleva al login conservando la página actual. Hay tres situaciones.

| Situación | Qué hace la aplicación |
| --- | --- |
| El token ha caducado y se navega a una ruta con sesión | Lo detecta el navegador. Cierra la sesión y lleva a `/login?redirect=<ruta>`, sin mensaje |
| El token ha caducado y se pulsa **Apuntarme** en el tablón | Lo detecta el navegador. Aviso «Inicia sesión para apuntarte a un evento.» y login con vuelta a la ficha |
| El servidor rechaza un token que el navegador daba por bueno (secreto cambiado, usuario borrado…) | El interceptor HTTP recibe un 401, cierra la sesión, muestra el mensaje del servidor y lleva a `/login?redirect=<ruta>` |

**Quién.** Usuario.

**Cómo probarlo (caducidad real, 1 minuto).**
1. Para el backend y arráncalo con sesiones de 1 minuto: `cd backend && JWT_EXPIRES_IN=1m npm start`.
2. Inicia sesión como `marta@demo.evently.test` y espera algo más de un minuto en el tablón.
3. Pulsa **Perfil** en la cabecera. Resultado: `/login?redirect=/perfil` y la cabecera ya muestra «Iniciar sesión».
4. Vuelve a entrar, espera otro minuto y pulsa **Apuntarme** en «Torneo relámpago de fútbol sala». Resultado: aviso «Inicia sesión para apuntarte a un evento.» y login con vuelta a la ficha.

**Cómo probarlo (rechazo del servidor).**
1. Con el backend normal (`npm start`), inicia sesión como Marta.
2. Para el backend y arráncalo con otro secreto: `JWT_SECRET=otro-secreto npm start`.
3. Sin recargar, pulsa **Perfil**. Resultado: aviso «Token inválido. Vuelve a iniciar sesión.» y `/login?redirect=/perfil`.
4. Al terminar, vuelve a arrancar el backend con `npm start`.

Si el token llega caducado al servidor, el mensaje es «La sesión ha caducado. Vuelve a iniciar sesión.».

**Casos límite.** Hasta que el usuario hace algo, la cabecera sigue mostrando la sesión aunque el token ya haya caducado (ver limitaciones).

**API.** Cualquier endpoint con sesión responde 401.

| ![Token caducado al navegar](capturas/informe/31-sesion-caducada.png) | ![Token rechazado por el servidor](capturas/informe/32-sesion-rechazada-servidor.png) |
| --- | --- |

### 4.5 Tablón de eventos: búsqueda y filtros

**Qué hace.** Lista los eventos **activos y no terminados**, ordenados por fecha, en páginas de 12. Cada tarjeta muestra:

- deporte, título, fecha, lugar y nivel;
- la ocupación, con una barra y los textos «Quedan N plazas», «¡Última plaza!» o «Sin plazas libres»;
- el estado (Abierto o Completo) y una insignia «Organizas» o «Inscrito»;
- la acción que corresponde: **Apuntarme**, **Darme de baja**, **Gestionar** (si eres el organizador) o el estado deshabilitado.

**Quién.** Todos. El invitado ve «Crea tu cuenta para apuntarte» en lugar de «Publicar evento».

**Cómo probarlo.**
1. Abre <http://localhost:4200/eventos>. Aparece «9 eventos encontrados».
2. Escribe `pádel` en **Buscar** (busca en título e instalación) y pulsa Enter → 2 eventos. La búsqueda se refleja en la URL (`?q=pádel`).
3. Pulsa **Limpiar**. Elige **Deporte** = Baloncesto, escribe `La Laguna` en **Zona** y pulsa **Aplicar filtros** → 3 eventos.
4. Añade **Nivel** = Avanzado → 1 evento («Baloncesto en el campus»). Un evento «Todos los niveles» encaja con cualquier nivel que se elija.
5. Recarga la página: los filtros se conservan, porque están en la URL.
6. Pulsa **Limpiar**. En **Fecha**, elige el día de «Pádel dobles nivel medio» (seed + 3 días) → solo aparece ese evento.

**Resultado esperado.** Los contadores, las tarjetas y la URL se actualizan con cada búsqueda.

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| Buscar `tenis` | «0 eventos encontrados» e ilustración «Ningún evento coincide con tu búsqueda» con el botón **Quitar filtros** |
| Buscar `padel` sin tilde | 0 resultados: la búsqueda no ignora las tildes (ver limitaciones) |
| `/eventos?fecha=2026-99-99` escrita a mano | Estado de error «No hemos podido cargar los eventos · Los datos enviados no son válidos» con botón **Reintentar** |
| Backend parado (en desarrollo, el proxy de Angular responde 500) | Aviso «Ha ocurrido un error en el servidor. Inténtalo de nuevo en unos minutos.» y estado «No hemos podido cargar los eventos» con **Reintentar** |

**API.** `GET /api/events?page=&limit=12&q=&disciplina=&nivel=&zona=&fecha=`. Con sesión, la respuesta permite marcar «Organizas» o «Inscrito» en cada tarjeta.

| ![Tablón como invitado](capturas/informe/01-tablon-invitado.png) | ![Filtros aplicados](capturas/informe/07-tablon-filtros.png) |
| --- | --- |

![Sin resultados](capturas/informe/08-tablon-sin-resultados.png)

### 4.6 Tablón: «Cargar más eventos»

**Qué hace.** Si hay más de 12 eventos, aparece el botón **Cargar más eventos**, que añade la página siguiente debajo de la actual.

**Quién.** Todos.

**Cómo probarlo.** El seed solo tiene 9 eventos, así que hay que publicar al menos 4 más. Si has cancelado o terminado alguno en otras pruebas, publica uno más por cada uno, o ejecuta antes `npm run seed`. Hazlo desde el formulario (4.10) o pega esto en una terminal con el backend en marcha:

```bash
TOKEN=$(curl -s http://localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"lucia@demo.evently.test","password":"evently-demo"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
for i in 1 2 3 4; do
  INICIO=$(node -p "new Date(Date.now() + ($i + 20) * 864e5).toISOString()")
  FIN=$(node -p "new Date(Date.now() + ($i + 20) * 864e5 + 36e5).toISOString()")
  curl -s -o /dev/null -w "Evento $i: %{http_code}\n" http://localhost:3000/api/events \
    -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
    -d "{\"titulo\":\"Pádel extra $i\",\"disciplina\":\"padel\",\"nivel\":\"todos\",\"ubicacion\":{\"instalacion\":\"Club de Pádel Las Mantecas\",\"zona\":\"La Laguna\"},\"fechaInicio\":\"$INICIO\",\"fechaFin\":\"$FIN\",\"aforoMin\":2,\"aforoMax\":4}"
done
```

**Resultado esperado.**

1. Se imprime `Evento 1: 201` … `Evento 4: 201`.
2. Al recargar el tablón aparece «13 eventos encontrados», con 12 tarjetas y el botón **Cargar más eventos**.
3. Al pulsarlo aparece la tarjeta 13 y el botón desaparece.

`npm run seed` borra estos eventos extra, porque los ha publicado una usuaria de demostración.


**API.** `GET /api/events?page=2&limit=12` (con los mismos filtros).

![Botón Cargar más](capturas/informe/38-tablon-cargar-mas.png)

### 4.7 Tablón: vista mapa

**Qué hace.** El conmutador **Lista / Mapa** muestra los eventos encontrados (con los mismos filtros) en un mapa de OpenStreetMap:

- un marcador por evento, con el icono y el color de su deporte;
- los marcadores cercanos se agrupan en un círculo con el número de eventos;
- los eventos sin coordenadas aparecen debajo, en una lista «Sin ubicación en el mapa».

**Quién.** Todos.

**Cómo probarlo.**
1. En el tablón, pulsa **Mapa**. La URL pasa a `?vista=mapa`.
2. Comprueba la nota «8 de 9 eventos aparecen en el mapa». Debajo, en «Sin ubicación en el mapa», aparece «Baloncesto en el Santiago Martín».
3. Pulsa un grupo (un círculo con un número): el mapa se acerca y separa los marcadores.
4. Pulsa el marcador de «Pádel dobles nivel medio». Se abre una ventana con fecha, lugar, «Completo: no quedan plazas» y el enlace **Ver ficha del evento**, que abre la ficha sin recargar la página.
5. Aplica un filtro (por ejemplo, Deporte = Pádel): el mapa solo muestra esos eventos.

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| Rueda del ratón sobre el mapa | No hace zoom ni «atrapa» el scroll de la página hasta que el mapa tiene el foco (clic o Tab) |
| Teclado | Los marcadores y grupos se alcanzan con Tab y se activan con Enter. Cada marcador tiene un nombre accesible («Título. Instalación, zona») |
| Error de la API | Estado «No hemos podido cargar el mapa» con **Reintentar**, y el aviso de error del servidor |

**API.** `GET /api/events?limit=50&page=…` con los filtros actuales: hasta 4 páginas, es decir, como máximo 200 eventos. Las teselas se piden a `tile.openstreetmap.org`.

| ![Vista mapa](capturas/informe/09-tablon-mapa.png) | ![Ventana de un marcador](capturas/informe/10-tablon-mapa-popup.png) |
| --- | --- |

### 4.8 Ficha del evento

**Qué hace.** Muestra todos los datos del evento:

- deporte, título, organizador y estado;
- cuándo (fecha y horas), dónde (instalación y zona), nivel y aforo (mínimo y máximo);
- la descripción;
- la lista de participantes con su ocupación;
- la sección **Ubicación**, con el mapa y los enlaces **Cómo llegar** y **Ver en OpenStreetMap**;
- el chat del evento;
- las acciones que correspondan a cada usuario.

**Quién.** Todos. Las acciones dependen del rol.

| Rol | Acciones que ve |
| --- | --- |
| Invitado | **Inicia sesión para apuntarte** |
| Usuario sin plaza | **Apuntarme** (o el aviso de evento completo) |
| Inscrito | **Darme de baja** |
| Organizador | **Editar evento** y **Cancelar evento** |

**Cómo probarlo.**
1. Como invitado, abre «Pádel madrugador» desde el tablón (**Ver detalles**).
2. Comprueba:
   - «Participantes (2/4)», con Carlos Rivero marcado como «Organizador»;
   - el mapa con su marcador;
   - **Cómo llegar**, que abre en una pestaña nueva las indicaciones de Google Maps hasta las coordenadas;
   - **Ver en OpenStreetMap**, que abre el punto en openstreetmap.org.
3. Abre «Baloncesto en el Santiago Martín», que no tiene coordenadas: no hay sección Ubicación ni mapa, y la dirección se ve en «Dónde».

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| `/eventos/0123456789abcdef01234567` (id inexistente) o `/eventos/abc` (id mal formado) | «Este evento no existe · Puede que el enlace esté mal o que el evento se haya eliminado.» con **Ver otros eventos** |
| Evento completo visto por alguien sin plaza | «El evento está completo. Si alguien se da de baja, volverá a haber plazas.», sin botón Apuntarme |
| Evento cancelado | «El organizador ha cancelado este evento.» (4.12) |
| Evento terminado | «Este evento ya se ha celebrado.» (4.21) |

**API.** `GET /api/events/:id`

| ![Ficha del evento](capturas/informe/11-ficha-evento.png) | ![Evento inexistente](capturas/informe/12-ficha-no-existe.png) |
| --- | --- |

### 4.9 Inscribirse y darse de baja (control de aforo)

**Qué hace.** Un usuario se apunta a un evento con plazas libres desde la tarjeta del tablón o desde la ficha, y se da de baja con confirmación.

El backend controla el aforo de forma **atómica**: dos personas no pueden ocupar la última plaza a la vez. **El organizador cuenta como inscrito y ocupa una plaza**: un evento con aforo 4 publicado por alguien empieza en 1/4. Por eso el organizador no puede darse de baja; si no puede ir, tiene que cancelar el evento.

**Quién.** Usuario (alta) e inscrito (baja).

**Cómo probarlo (aforo, con «Pádel madrugador», 2/4).**
1. Como **Lucía**, en el tablón, la tarjeta de «Pádel madrugador» muestra «2/4 apuntados · Quedan 2 plazas».
2. Pulsa **Apuntarme**. Resultado:
   - aviso «Inscripción realizada correctamente»;
   - la tarjeta pasa a «3/4 apuntados · ¡Última plaza!», con la insignia «Inscrito» y el botón **Darme de baja**.
3. En otra ventana (de incógnito), como **Iván**, apúntate al mismo evento. El evento pasa a 4/4 y el estado a «Completo».
4. Con una cuenta nueva (regístrala), abre la ficha: «El evento está completo…» y sin botón Apuntarme.
5. Como Lucía, en la ficha, pulsa **Darme de baja**. Aparece el diálogo «¿Darte de baja? · Liberarás tu plaza para que otra persona pueda apuntarse.».
   - Escape o **Volver** lo cierran.
   - **Sí, darme de baja** confirma: aviso «Baja realizada correctamente», «Participantes (3/4)» y vuelve a aparecer **Apuntarme**.

**Casos límite** (también se pueden comprobar llamando a la API directamente):

| Prueba | Respuesta |
| --- | --- |
| Apuntarse a un evento completo | 409 «El evento está completo: no quedan plazas libres» |
| Apuntarse dos veces | 409 «Ya estás inscrito en este evento» |
| El organizador intenta darse de baja | 409 «El organizador no puede darse de baja de su propio evento; debe cancelarlo» (en la interfaz no aparece el botón) |
| Apuntarse a un evento cancelado o terminado | 409 «No te puedes inscribir en un evento cancelado» / «…que ya ha terminado» |
| Baja en un evento terminado | 409 «No puedes darte de baja de un evento que ya ha terminado» |

**API.** `POST /api/events/:id/inscripcion` (201), `DELETE /api/events/:id/inscripcion` (200).

| ![Inscripción desde el tablón](capturas/informe/14-tablon-inscripcion.png) | ![Confirmar baja](capturas/informe/15-ficha-confirmar-baja.png) |
| --- | --- |

![Evento completo visto por alguien sin plaza](capturas/informe/13-ficha-completo.png)

### 4.10 Publicar un evento

**Qué hace.** Formulario para crear un evento con:

- título, descripción (opcional), deporte y nivel;
- instalación y zona;
- fecha, hora de inicio y hora de fin;
- aforo mínimo y máximo;
- su ubicación en el mapa (opcional, ver 4.13).

Al publicarlo se abre su ficha y el evento aparece en el tablón.

**Quién.** Usuario.

**Cómo probarlo.**
1. Inicia sesión como **Iván** y pulsa **Publicar evento**. Se abre `/eventos/nuevo`.
2. Pulsa **Publicar en el tablón** sin rellenar nada: aparecen los errores de los campos obligatorios y el foco va al primero (Título).
3. Rellena el formulario:
   - Título `Fútbol 7 en La Verdellada`, Deporte Fútbol, Nivel Intermedio;
   - Instalación `Campo de fútbol de La Verdellada`, Zona `La Laguna`;
   - una fecha futura, de 19:00 a 20:30;
   - aforo de 10 a 14.
4. (Opcional) Busca la ubicación (4.13).
5. Pulsa **Publicar en el tablón**.

**Resultado esperado.**

- Aviso «¡Evento publicado! Ya aparece en el tablón.»
- La ficha del nuevo evento muestra «Participantes (1/14)», porque el organizador ya ocupa su plaza.
- En el perfil de Iván aparece en «Organizo».

La ayuda del aforo lo recuerda: «el máximo incluye tu plaza. Con aforo 10, caben 9 personas más».

**Casos límite.**

| Prueba | Mensaje |
| --- | --- |
| Fecha pasada | «La fecha y hora de inicio deben ser futuras.» |
| Aforo mínimo 12 y máximo 10 | «Debe ser mayor o igual que el aforo mínimo.» |
| Hora de fin anterior a la de inicio | «Debe ser posterior a la hora de inicio.» |
| Aforo menor que 2 o mayor que 200 | «El aforo máximo es al menos 2 personas.» / «El máximo permitido es 200.» |
| Título de menos de 3 caracteres o de más de 80 | Error en el campo (también lo valida el backend y devuelve 400 con `detalles`) |

**API.** `POST /api/events` (201).

| ![Validación al publicar](capturas/informe/16-publicar-validacion.png) | ![Evento publicado](capturas/informe/18-evento-publicado.png) |
| --- | --- |

### 4.11 Editar un evento

**Qué hace.** El organizador cambia los datos de su evento con el mismo formulario, ya relleno. El aforo máximo no puede bajar del número de inscritos.

**Quién.** Organizador.

**Cómo probarlo.**
1. En la ficha del evento publicado en 4.10, pulsa **Editar evento**. Se abre `/eventos/:id/editar`.
2. Cambia el título a `Fútbol 7 en La Verdellada (campo 2)` y el aforo máximo a 16.
3. Pulsa **Guardar cambios**. Resultado: aviso «Cambios guardados.» y ficha actualizada («Participantes (1/16)»).

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| En «Pachanga de fútbol 7» (3 inscritos), como Iván, poner aforo máximo 2 | «No puede ser menor que los 3 inscritos actuales.» |
| Por API: bajar el aforo de «Pádel dobles» (4 inscritos) a 3 | 409 «El aforo máximo no puede ser menor que el número de inscritos (4)» |
| Abrir `/eventos/<id de un evento ajeno>/editar` | «No puedes editar este evento · Solo el organizador puede editar este evento.» (por API: 403 «Solo el organizador puede modificar este evento») |
| Editar un evento cancelado o terminado | «Este evento ya no se puede editar porque está cancelado o ha terminado.» (por API: 409) |

**API.** `GET /api/events/:id`, `PUT /api/events/:id`.

![Editar evento](capturas/informe/19-editar-evento.png)

### 4.12 Cancelar un evento

**Qué hace.** El organizador cancela su evento tras confirmarlo. El evento **no se borra**:

- se marca como cancelado y desaparece del tablón;
- sigue visible en su ficha y en el perfil del organizador;
- su chat pasa a solo lectura;
- ya nadie puede apuntarse.

**Quién.** Organizador.

**Cómo probarlo.**
1. En la ficha del evento de 4.10, pulsa **Cancelar evento**.
2. En el diálogo «¿Cancelar este evento? · Los participantes verán el evento como cancelado y ya no se podrá apuntar nadie. Esta acción no se puede deshacer.», pulsa **Sí, cancelar evento**. **No, mantenerlo** lo cierra sin cambios.

**Resultado esperado.**

- Aviso «Evento cancelado. Los inscritos lo verán como cancelado.»
- La insignia del evento pasa a «Cancelado» y aparece el aviso «El organizador ha cancelado este evento.».
- Las acciones desaparecen y el chat muestra «El evento está cancelado: el chat es de solo lectura.».
- El evento ya no está en el tablón. En «Mi perfil → Organizo» aparece como «Cancelado».

**Casos límite.** Cancelar dos veces devuelve 409 «El evento ya está cancelado». Apuntarse a un evento cancelado devuelve 409.

**API.** `DELETE /api/events/:id` (200, borrado lógico).

| ![Confirmar cancelación](capturas/informe/20-cancelar-confirmacion.png) | ![Evento cancelado](capturas/informe/21-evento-cancelado.png) |
| --- | --- |

### 4.13 Selector de ubicación y geocodificación

**Qué hace.** En el formulario de publicar o editar, el bloque «Ubicación en el mapa» permite situar el evento de tres formas:

- **buscando una dirección**: el backend la consulta en Nominatim y se elige uno de los resultados;
- **haciendo clic en el mapa o arrastrando el pin**;
- **escribiendo la latitud y la longitud a mano**.

La ubicación es opcional. **Quitar la ubicación del mapa** la elimina.

**Quién.** Usuario, dentro del formulario.

**Cómo probarlo.**
1. En `/eventos/nuevo`, rellena Instalación y Zona. Aparece el botón **Buscar «Campo de fútbol de La Verdellada, La Laguna»**, que lanza la búsqueda con esos datos.
2. O bien escribe `Polideportivo La Verdellada, La Laguna` en **Buscar dirección o lugar** y pulsa Enter. Aparece la lista de resultados con el estado «1 resultado. Elige uno para colocar el pin.».
3. Elige un resultado: el mapa se centra, aparece el pin, se rellenan latitud y longitud y se anuncia «Pin colocado en …».
4. Haz clic en otro punto del mapa o arrastra el pin: cambian las coordenadas.

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| Buscar algo inexistente (`zzzz lugar inexistente`) | «No hemos encontrado ese lugar. Prueba con otra búsqueda o haz clic en el mapa.» |
| Latitud `95` escrita a mano | «Indica la latitud (entre -90 y 90) y la longitud (entre -180 y 180).» |
| Búsqueda de menos de 3 caracteres (por API) | 400 «Escribe al menos 3 caracteres para buscar» |
| Más de 30 búsquedas por minuto del mismo usuario | 429 con `Retry-After` |
| Nominatim caído o lento | 502/504 «…Coloca el pin en el mapa a mano.» |
| Resultado poco preciso | Nominatim puede devolver un lugar cercano pero distinto: la búsqueda del paso 2 devolvió «Polideportivo Central, Avenida Ángel Guimerá Jorge…». Conviene revisar el pin antes de publicar |

**API.** `GET /api/geocode?q=…` (requiere sesión). Las coordenadas viajan en `ubicacion.coordenadas` como punto GeoJSON.

![Selector de ubicación](capturas/informe/17-publicar-ubicacion.png)

### 4.14 Mapa de la ficha y «Cómo llegar»

**Qué hace.** En la ficha de un evento con coordenadas, la sección **Ubicación** muestra:

- un mapa con su marcador;
- **Cómo llegar**: indicaciones de Google Maps hasta el punto, en una pestaña nueva;
- **Ver en OpenStreetMap**: el punto ampliado en openstreetmap.org.

La atribución «© Colaboradores de OpenStreetMap» está siempre visible.

**Quién.** Todos.

**Cómo probarlo.** Abre «Pádel madrugador». Los enlaces apuntan a:

- **Cómo llegar**: `https://www.google.com/maps/dir/?api=1&destination=28.4668,-16.4039`
- **Ver en OpenStreetMap**: `https://www.openstreetmap.org/?mlat=28.4668&mlon=-16.4039#map=17/28.4668/-16.4039`

**Casos límite.** Un evento sin coordenadas («Baloncesto en el Santiago Martín») no tiene sección Ubicación ni enlaces (4.8).

**API.** Ninguna aparte de `GET /api/events/:id`.

### 4.15 Perfil: editar mis datos

**Qué hace.** Muestra y permite editar el nombre, el nivel de juego, los deportes favoritos y la zona habitual.

- **Guardar** solo se activa si hay cambios.
- **Descartar** deshace los cambios sin guardar.
- El perfil incluye también el selector de tema (4.19).

**Quién.** Usuario.

**Cómo probarlo.**
1. Como Lucía, abre **Perfil**: «Lucía Ortega», nivel Intermedio, deportes Pádel y Vóley playa, zona La Laguna.
2. Cambia la zona a `Santa Cruz`, marca Baloncesto y elige nivel Avanzado. Aparece **Descartar**.
3. Pulsa **Guardar cambios**. Resultado: aviso «Tus datos se han guardado.». Los cambios se mantienen al recargar.

**Casos límite.** Si se borra el nombre aparece «El nombre es obligatorio.» y no se guarda. Al cambiar el nombre, la cabecera actualiza las iniciales.

**API.** `GET /api/users/me`, `PUT /api/users/me`.

![Perfil](capturas/informe/22-perfil.png)

### 4.16 Perfil: mis eventos y mis inscripciones

**Qué hace.** Dos pestañas:

- **Organizo**: mis eventos, incluidos los cancelados y los terminados, con su estado.
- **Me he apuntado**: los eventos en los que participo sin organizarlos.

Cada fila enlaza con la ficha del evento.

**Quién.** Usuario.

**Cómo probarlo.**
1. Como Lucía: «Organizo 3» (Pádel dobles, Vóley playa, Baloncesto en el Santiago Martín) y «Me he apuntado 2» (Torneo relámpago, Baloncesto en el campus).
2. Las pestañas también se cambian con las flechas ← → del teclado.

**Casos límite.** Si una pestaña está vacía, muestra una ilustración con **Publicar mi primer evento** o **Explorar el tablón**.

**API.** `GET /api/users/me/eventos`, `GET /api/users/me/inscripciones`.

### 4.17 Calendario mensual

**Qué hace.** En el perfil, un calendario de lunes a domingo con los eventos que organizo o a los que voy, en dos estilos distintos: «Organizas» y «Te has apuntado».

- Muestra hasta 2 eventos por día y resume el resto con «+N más».
- Al pulsar un día se ve su detalle: hora, lugar, rol y enlace a la ficha.
- Los eventos cancelados no aparecen.

**Quién.** Usuario.

**Cómo probarlo.**
1. Como Lucía, en el perfil: el título del calendario es el mes actual y se anuncia «Diciembre de 2026. 5 eventos este mes.» (el número depende del mes).
2. Hoy aparece resaltado y seleccionado.
3. Pulsa el día de «Pádel dobles nivel medio». El detalle muestra «Pádel dobles nivel medio · 18:00–19:30 · Club de Pádel Las Mantecas, La Laguna · Organizas».
4. Usa **Mes anterior**, **Mes siguiente** y **Hoy**.
5. Teclado:
   - flechas: ±1 día o ±1 semana;
   - Inicio / Fin: principio o fin de la semana;
   - RePág / AvPág: mes anterior o siguiente;
   - Enter: abrir el día.

**Casos límite.**

- Un día sin eventos muestra «No tienes eventos este día.».
- Un mes sin eventos anuncia «No tienes eventos este mes.».
- Pulsar un día de otro mes (atenuado) lleva a ese mes.
- Por API, `mes=2026-13` devuelve 400 «El mes debe tener el formato YYYY-MM».

**API.** `GET /api/users/me/calendario?mes=YYYY-MM`

![Calendario](capturas/informe/23-calendario.png)

### 4.18 Chat del evento

**Qué hace.** Cada ficha incluye un chat que solo pueden leer y escribir el organizador y los inscritos.

- Los mensajes llegan **en tiempo real** (Socket.IO), sin recargar.
- Los mensajes del organizador llevan la etiqueta «Organizador»; los propios aparecen como «Tú».
- Cada usuario puede borrar sus mensajes y el organizador puede borrar cualquiera. En su lugar queda «Mensaje eliminado».
- El chat queda en **solo lectura** si el evento está cancelado o ha terminado.

**Quién.** Organizador e inscritos. Los demás ven «Inscríbete para participar en el chat»; el invitado, además, ve **Inicia sesión**.

**Cómo probarlo (dos usuarios).**
1. Ventana normal: **Lucía** (organizadora). Ventana de incógnito: **Carlos** (inscrito). Ambos abren «Pádel dobles nivel medio».
2. Los dos ven los 6 mensajes del seed. El tercero, de Iván, aparece como «Mensaje eliminado».
3. Carlos escribe `Confirmo: llevo las bolas nuevas` y pulsa Enter. **El mensaje aparece al instante en la ventana de Lucía** (en las pruebas tardó unos 25 ms).
4. Mayús + Enter inserta un salto de línea. El contador muestra los caracteres usados de 500.
5. Botones de borrar:
   - Carlos solo tiene el de su propio mensaje («Eliminar mensaje de ti»);
   - Lucía, como organizadora, tiene uno en cada mensaje.
6. Lucía borra el mensaje de Carlos y confirma en el diálogo «¿Eliminar este mensaje? · Los demás verán «Mensaje eliminado» en su lugar.». En la ventana de Carlos cambia al instante.

**Otros comportamientos comprobados.**

- **Historial.** Se cargan los 20 mensajes más recientes. Si hay más, aparece **Cargar mensajes anteriores** (probado con 23 mensajes).
- **Mensajes nuevos.** Si el usuario está leyendo arriba y llega un mensaje, aparece el botón **Hay mensajes nuevos**, que baja hasta el final.
- **Sin tiempo real.** Si Socket.IO no conecta, el chat muestra «Reconectando… Los mensajes se actualizan cada pocos segundos.» y sigue recibiendo mensajes consultando la API periódicamente.

**Casos límite.**

| Prueba | Qué pasa |
| --- | --- |
| Mensaje vacío o solo con espacios | El botón Enviar está deshabilitado |
| Más de 500 caracteres | El contador marca el exceso (p. ej. «520/500») y Enviar se deshabilita. Por API: 400 «El mensaje no puede superar los 500 caracteres» |
| Más de 10 mensajes en un minuto | 429 «Estás enviando mensajes muy rápido. Espera N s.» con `Retry-After` |
| Un inscrito borra un mensaje ajeno (por API) | 403 «Solo puedes eliminar tus propios mensajes» |
| Leer el chat de un evento en el que no participas (por API) | 403 «Inscríbete en el evento para participar en el chat» |
| Sin sesión (por API) | 401 |
| Evento cancelado | Aviso «El evento está cancelado: el chat es de solo lectura.» y sin caja de texto |
| Evento terminado | Aviso «El evento ya ha terminado: el chat es de solo lectura.». Por API, 409 al escribir |
| Darse de baja | El usuario sale de la sala del chat y deja de ver los mensajes |

**API.** `GET/POST /api/events/:id/mensajes` y `DELETE /api/events/:id/mensajes/:mensajeId`, más los eventos de Socket.IO del apartado 6.

| ![Chat](capturas/informe/26-chat.png) | ![Mensaje recibido en tiempo real](capturas/informe/27-chat-tiempo-real.png) |
| --- | --- |

![Borrar mensaje](capturas/informe/28-chat-borrar.png)

### 4.19 Modo oscuro

**Qué hace.** La interfaz tiene una paleta clara y otra oscura. En **Perfil → Tema** se elige:

- **Automático**: sigue el modo del sistema operativo;
- **Claro**;
- **Oscuro**.

La elección se guarda en el navegador y se mantiene al recargar y al navegar.

**Quién.** Todos.

- El modo Automático funciona también sin sesión.
- El selector manual está en el perfil, así que solo lo usa quien ha iniciado sesión.

**Cómo probarlo.**
1. En el perfil, elige **Oscuro**: toda la aplicación cambia al momento.
2. Recarga y ve al tablón: sigue en oscuro.
3. Elige **Automático** y cambia el modo del sistema operativo: la aplicación lo sigue.

**API.** Ninguna (se guarda en `localStorage`, clave `evently_tema`).

| ![Perfil en oscuro](capturas/informe/24-perfil-oscuro.png) | ![Tablón en oscuro](capturas/informe/25-tablon-oscuro.png) |
| --- | --- |

### 4.20 Responsive y menú móvil

**Qué hace.** Todas las pantallas se adaptan a móvil sin desplazamiento horizontal (comprobado a 390 px de ancho en tablón, ficha y perfil).

- La navegación pasa a un **menú** desplegable (botón «Abrir menú» / «Cerrar menú»).
- Los filtros del tablón se pliegan tras un botón **Filtros**, que indica cuántos hay aplicados.
- El calendario y el chat se reorganizan para pantallas estrechas.

**Quién.** Todos.

**Cómo probarlo.**
1. Abre las herramientas de desarrollo del navegador, activa la vista de dispositivo (por ejemplo, iPhone 12/13 a 390×844) y recarga.
2. Pulsa el botón de menú: aparecen Tablón, Publicar evento, Perfil y Salir (o Iniciar sesión y Regístrate).
3. Escape cierra el menú, y navegar a otra página también.
4. Pulsa **Filtros** en el tablón para desplegar los filtros avanzados.

| ![Tablón en móvil](capturas/informe/33-movil-tablon.png) | ![Menú móvil](capturas/informe/34-movil-menu.png) |
| --- | --- |

| ![Ficha en móvil](capturas/informe/36-movil-ficha.png) | ![Calendario en móvil](capturas/informe/35-movil-calendario.png) |
| --- | --- |

### 4.21 Evento finalizado

**Qué hace.** Cuando un evento ya ha terminado (su `fechaFin` ha pasado):

- desaparece del tablón y del mapa;
- su ficha muestra «Este evento ya se ha celebrado.», sin acciones de inscripción, edición ni cancelación;
- el chat queda en solo lectura;
- en el perfil del organizador aparece como «Finalizado».

**Quién.** Todos.

**Cómo probarlo.** Como el seed no tiene eventos pasados, mueve uno al pasado desde la raíz del repositorio. Con Docker en marcha, este comando reescribe las fechas de la «Pachanga de fútbol 7» para que empezara hace 3 horas y terminara hace 1:

```bash
docker compose exec -T mongo sh -c 'mongosh -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin --quiet e11_encuentros --eval "db.eventos.updateOne({ titulo: \"Pachanga de fútbol 7 en La Manzanilla\" }, { \$set: { fechaInicio: new Date(Date.now() - 3*3600e3), fechaFin: new Date(Date.now() - 3600e3) } })"'
```

Después, como Iván, abre **Perfil → Organizo → Pachanga de fútbol 7 en La Manzanilla**. Resultado:

- la insignia «Finalizado»;
- el aviso «Este evento ya se ha celebrado.»;
- el chat con sus 3 mensajes y el aviso «El evento ya ha terminado: el chat es de solo lectura.».

`npm run seed` deja el evento como estaba.

**API.** Escribir en el chat devuelve 409; darse de baja también («No puedes darte de baja de un evento que ya ha terminado»).

![Evento finalizado](capturas/informe/29-evento-finalizado.png)

### 4.22 Página 404

**Qué hace.** Cualquier ruta desconocida muestra una página «404 · Esta página no existe» con el botón **Volver a los eventos** y el título de pestaña «Página no encontrada · Evently».

En la API, una ruta inexistente responde 404 en JSON: `{"mensaje":"No existe la ruta GET /api/nada"}`.

**Quién.** Todos.

**Cómo probarlo.** Abre <http://localhost:4200/esto-no-existe>.

![Página 404](capturas/informe/30-pagina-404.png)

### 4.23 Accesibilidad

**Qué hace.** La interfaz está pensada para usarse con teclado y lector de pantalla:

- **Navegación.** Hay un enlace **Saltar al contenido**, que es lo primero que se enfoca con Tab. El foco es visible en todos los controles.
- **Formularios.** Las etiquetas están asociadas a sus campos. Los errores se enlazan con `aria-describedby` y `aria-invalid`, y al enviar con errores el foco va al primer campo erróneo.
- **Mensajes.** Los avisos y los cambios de estado se anuncian con `role="status"`, `role="alert"` y `aria-live`.
- **Componentes.** Los diálogos usan `<dialog>` nativo: atrapan el foco y se cierran con Escape. Las pestañas siguen el patrón ARIA *tabs* y el calendario el patrón *grid*, con navegación por flechas.
- **Mapas.** Los marcadores tienen nombre accesible y se alcanzan con el teclado.
- **Contraste.** Se cumple en claro y en oscuro.

**Cómo probarlo.**
1. En el tablón, pulsa Tab: aparece **Saltar al contenido**. Enter lleva el foco al contenido principal.
2. Recorre el formulario de publicar, el calendario (flechas) y los diálogos (Escape) solo con el teclado.
3. Para una auditoría automática, consulta el apartado 7: los E2E pasan axe-core. Además, para este informe se pasó axe-core (WCAG 2.0 y 2.1, niveles A y AA) por 12 pantallas en modo claro y oscuro, en escritorio y en móvil: **48 análisis, 0 incumplimientos**. Las pantallas fueron:
   - login, registro y 404;
   - tablón (invitado, lista y mapa);
   - ficha como invitado y con chat;
   - publicar y editar;
   - perfil con calendario;
   - onboarding.

![Foco visible con teclado](capturas/informe/37-foco-teclado.png)

---

## 5. Flujos de prueba de principio a fin

Antes de cada flujo: `cd backend && npm run seed`, con el backend y el frontend en marcha.

### Flujo A · Visitante que se registra y se apunta (≈ 3 min, un usuario)

1. Sin sesión, abre <http://localhost:4200>. Se carga el tablón con 9 eventos (4.5).
2. Busca `pádel`, quita la búsqueda y pasa a **Mapa**. Pulsa un marcador y abre su ficha desde la ventana (4.7).
3. En la ficha de «Vóley playa al atardecer», pulsa **Inicia sesión para apuntarte** y, en el login, **Regístrate gratis**.
4. Regístrate con un email nuevo. Llegas a la bienvenida; pulsa **Ir directamente al tablón** (4.1).
5. Apúntate a «Vóley playa al atardecer» desde su tarjeta: pasa de 2/8 a 3/8 con la insignia «Inscrito» (4.9).
6. Ve a **Perfil**: el evento aparece en «Me he apuntado» y en el calendario como «Te has apuntado» (4.16, 4.17).
7. Pulsa **Salir** (4.2).

### Flujo B · Aforo con dos usuarios (≈ 2 min)

Ventana normal: **Lucía**. Ventana de incógnito: **Iván**.

1. Ambos abren «Pádel madrugador»: «Participantes (2/4)».
2. Lucía pulsa **Apuntarme**. Iván recarga y ve 3/4, «¡Última plaza!».
3. Iván pulsa **Apuntarme**. El evento queda en 4/4, «Completo».
4. Abre la ficha con una tercera cuenta (o regístrala). Ve «El evento está completo…» y no puede apuntarse.
5. Lucía pulsa **Darme de baja** y confirma. La plaza queda libre (3/4) y la tercera cuenta, al recargar, ve **Apuntarme**.

Conclusión que se demuestra: el organizador (Carlos) ocupa una de las 4 plazas, así que solo cabían 3 personas más.

### Flujo C · Organizar un evento completo (≈ 3 min, un usuario)

1. Como **Iván**, pulsa **Publicar evento**. Pulsa publicar sin datos para ver la validación (4.10).
2. Rellena el formulario. En «Ubicación en el mapa», pulsa **Buscar «…»** o busca una dirección, elige un resultado y ajusta el pin con un clic (4.13).
3. Publica. En la ficha aparecen 1/14, el mapa y **Cómo llegar** (4.14).
4. Pulsa **Editar evento**, cambia el título y guarda (4.11).
5. Pulsa **Cancelar evento** y confirma (4.12). Comprueba que ya no está en el tablón y que en el perfil aparece como «Cancelado».

### Flujo D · Chat en tiempo real (≈ 2 min, dos usuarios)

1. Ventana normal: **Lucía**. Ventana de incógnito: **Carlos**. Ambos en «Pádel dobles nivel medio» (4.18).
2. Carlos escribe un mensaje y aparece al instante en la pantalla de Lucía.
3. Lucía responde, y luego borra el mensaje de Carlos. Carlos ve «Mensaje eliminado» sin recargar.
4. Con una cuenta nueva, abre el mismo evento: ve «Inscríbete para participar en el chat» y no puede leer los mensajes.

### Flujo E · Repaso visual (≈ 1 min)

1. En **Perfil → Tema**, elige **Oscuro** y recorre el tablón, una ficha y el calendario (4.19).
2. Pasa a la vista de móvil y abre el menú (4.20).
3. Visita una ruta inexistente (4.22).

---

## 6. Referencia de la API

Prefijo `http://localhost:3000/api`. Las peticiones con sesión llevan la cabecera `Authorization: Bearer <token>`. Los errores tienen siempre la forma `{ "mensaje": "…", "detalles": { "campo": "…" } }`.

Códigos comunes a todos los endpoints:

- **400**: datos o id no válidos;
- **401**: sin token, token caducado o token inválido;
- **404**: recurso o ruta inexistente;
- **500**: error interno, sin detalles.

| Método | Ruta | Sesión | Descripción | Respuestas principales |
| --- | --- | --- | --- | --- |
| GET | `/ping` | No | Comprobación de estado | 200 |
| POST | `/auth/register` | No | Registro (`nombre`, `email`, `password` de al menos 6 caracteres). Devuelve `{ token, usuario }` | 201 · 400 · 409 (email existente) |
| POST | `/auth/login` | No | Inicio de sesión. Devuelve `{ token, usuario }` | 200 · 400 · 401 (credenciales incorrectas) |
| GET | `/events` | Opcional | Eventos activos y no terminados. Query: `page`, `limit` (máx. 50), `q`, `disciplina`, `nivel`, `zona`, `fecha` (YYYY-MM-DD). Devuelve `{ eventos, paginacion }` | 200 · 400 |
| GET | `/events/:id` | Opcional | Detalle del evento | 200 · 400 · 404 |
| POST | `/events` | Sí | Publicar. El organizador queda inscrito | 201 · 400 |
| PUT | `/events/:id` | Organizador | Edición parcial (el aforo no puede bajar de los inscritos; `coordenadas: null` las quita) | 200 · 400 · 403 · 404 · 409 (cancelado, terminado o aforo menor que los inscritos) |
| DELETE | `/events/:id` | Organizador | Cancelar (borrado lógico) | 200 · 403 · 404 · 409 (ya cancelado) |
| POST | `/events/:id/inscripcion` | Sí | Apuntarse, con control de aforo atómico | 201 · 404 · 409 (completo, ya inscrito, cancelado o terminado) |
| DELETE | `/events/:id/inscripcion` | Sí | Darse de baja | 200 · 404 · 409 (no inscrito, organizador, cancelado o terminado) |
| GET | `/events/:id/mensajes` | Organizador o inscrito | Chat, del mensaje más reciente al más antiguo. Query: `antes` (cursor) y `limite` (20 por defecto, máx. 50). Devuelve `{ mensajes, hayMas, cursor, soloLectura, motivoSoloLectura, rol }` | 200 · 403 · 404 |
| POST | `/events/:id/mensajes` | Organizador o inscrito | Publicar `{ texto }` (de 1 a 500 caracteres) | 201 · 400 · 403 · 409 (solo lectura) · 429 (más de 10 mensajes/min, con `Retry-After`) |
| DELETE | `/events/:id/mensajes/:mensajeId` | Autor u organizador | Borrado lógico | 200 · 403 · 404 |
| GET | `/geocode?q=` | Sí | Busca una dirección en Nominatim. Devuelve `{ resultados: [{ nombre, lat, lng }], cache }` (máx. 5 resultados) | 200 · 400 (menos de 3 o más de 200 caracteres) · 429 (más de 30/min por usuario) · 502/503/504 (Nominatim) |
| GET | `/users/me` | Sí | Perfil de la sesión | 200 |
| PUT | `/users/me` | Sí | Editar `nombre`, `nivel` y `preferencias` (`disciplinas`, `zona`) | 200 · 400 |
| GET | `/users/me/eventos` | Sí | Eventos que organizo (incluye cancelados y terminados) | 200 |
| GET | `/users/me/inscripciones` | Sí | Eventos en los que participo sin organizarlos | 200 |
| GET | `/users/me/calendario?mes=YYYY-MM` | Sí | Eventos no cancelados que organizo o a los que voy en la cuadrícula del mes, con su `rol` (máx. 500) | 200 · 400 (mes ausente o mal formado) |

Más detalle del contrato de eventos en [`docs/api-eventos.md`](api-eventos.md) y [`docs/contrato-api.md`](contrato-api.md).

### Eventos de Socket.IO (chat)

La conexión va al mismo servidor y puerto que la API (`/socket.io`). El cliente se identifica con su JWT en el *handshake* (`auth: { token }`); sin un token válido, la conexión se rechaza. Solo se escribe por la API REST: Socket.IO sirve para recibir los cambios.

| Sentido | Evento | Datos | Cuándo |
| --- | --- | --- | --- |
| Cliente → servidor | `chat:unirse` | `{ eventoId }` → confirmación `{ ok, rol, soloLectura }` o `{ ok: false, status, mensaje }` | Al abrir la ficha. El servidor comprueba que el usuario participa y lo mete en la sala `evento:<id>` |
| Cliente → servidor | `chat:salir` | `{ eventoId }` | Al salir de la ficha |
| Servidor → sala | `chat:mensaje` | El mensaje publicado | Tras cada `POST /mensajes` |
| Servidor → sala | `chat:borrado` | `{ _id, evento }` | Tras cada `DELETE /mensajes/:id` |
| Servidor → sala | `chat:estado` | `{ evento, soloLectura, motivoSoloLectura }` | Al cancelar el evento |
| Servidor → usuario | `chat:expulsado` | `{ evento }` | Al darse de baja. El servidor lo saca de la sala en todas sus conexiones |

---

## 7. Pruebas automáticas

### Suites y números

Ejecutadas sobre `develop` (commit `52e6679`) el 11 de diciembre de 2026, todas en verde:

| Suite | Herramienta | Ficheros | Tests | Comando |
| --- | --- | --- | --- | --- |
| Frontend | **Vitest** (Angular `ng test`, jsdom) | 31 | **200** | `cd frontend && npx ng test --watch=false` |
| Backend | **Jest + Supertest** | 9 | **117** | `cd backend && npm test` |
| Extremo a extremo | **Playwright** (Chromium) + **axe-core** | 10 | **51** | `npm run test:e2e` (en la raíz) |

**Requisitos para ejecutarlas.**

- **Vitest y Jest** no necesitan base de datos. Los servicios del backend se simulan y los tests del chat usan una MongoDB en memoria (`mongodb-memory-server`, que descarga el binario la primera vez).
- **Playwright** necesita MongoDB en marcha y, la primera vez, `npm install && npx playwright install chromium` en la raíz.
  - Arranca el backend y el frontend si no están ya levantados.
  - Crea sus propios datos (títulos `[E2E]` y emails `e2e-…@example.test`) y los borra al terminar. No toca los datos del seed.
  - `npm run test:e2e:report` abre el informe HTML.

**Qué cubren.**

- **Backend (Jest)**: endpoints de autenticación, eventos (listado, filtros, publicación, edición, cancelación, inscripción y aforo), usuarios y calendario, geocodificación, chat (con MongoDB en memoria), middlewares, validación de coordenadas y el limitador de frecuencia.
- **Frontend (Vitest)**: servicios (autenticación, API, chat, geocodificación, tema), interceptor y *guards*, y componentes (formularios, tablón, tarjeta, ficha, perfil, calendario, mapa, selector de ubicación, chat y diálogos).
- **E2E (Playwright)**, por fichero:

  | Fichero | Tests | Qué cubre |
  | --- | --- | --- |
  | `auth` | 3 | Registro, login y redirecciones |
  | `flujos` | 10 | Sesión persistente, token rechazado, 404, publicar → ficha → tablón → perfil, inscripción y baja, aforo con organizador, invitado que vuelve al evento, edición y cancelación, edición del perfil |
  | `tablon` | 1 | Filtro por zona |
  | `api-eventos`, `api-inscripcion`, `api-usuarios` | 13 | La API directamente |
  | `mapa` | 5 | Mapa del tablón, ficha y formulario |
  | `calendario` | 4 | Calendario del perfil |
  | `chat` | 5 | Chat con dos navegadores a la vez: tiempo real, permisos, borrado y solo lectura |
  | `marca` | 10 | Iconos, manifest, logotipo, ausencia de emojis, modo claro y oscuro |

**Accesibilidad (axe-core).** Los E2E de mapa, calendario y chat pasan `@axe-core/playwright` con las reglas WCAG 2.0 y 2.1 A/AA (`e2e/utils/accesibilidad.ts`), en modo claro y oscuro, y fallan si hay cualquier incumplimiento. El barrido adicional del apartado 4.23 (48 análisis) tampoco encontró ninguno.

### Integración continua (GitHub Actions)

El workflow `CI` (`.github/workflows/main.yml`) se ejecuta en cada Pull Request hacia `develop`, `main` o `feature/**`, en cada push a `develop` y `main`, y a mano. Sus cuatro trabajos usan Node.js 24 y corren en paralelo:

| Trabajo | Qué hace |
| --- | --- |
| **Instalación y build** | `npm ci` en raíz, backend y frontend, y build del frontend como prueba de humo |
| **Tests unitarios (frontend)** | Vitest con cobertura; la sube a **Codecov** |
| **Tests unitarios (backend)** | Jest con cobertura; la sube a **Codecov** |
| **Tests End-to-End (Playwright)** | Levanta un servicio MongoDB 7, instala Chromium y ejecuta toda la suite E2E, incluidas las comprobaciones de axe |

Codecov añade al PR la comprobación `codecov/patch`, que mide la cobertura de las líneas cambiadas.

---

## 8. Limitaciones conocidas y mejoras futuras

### Servicios externos

1. **Nominatim público.** La geocodificación usa el servidor gratuito de OpenStreetMap, cuya política obliga a no pasar de 1 petición por segundo. El backend lo respeta con:
   - una cola global (como máximo 10 búsquedas en espera; si no, 503 «El buscador de direcciones está ocupado»);
   - un límite de 30 búsquedas por minuto y usuario;
   - una caché de 24 horas.

   Con varios usuarios publicando a la vez, las búsquedas se ralentizan. Además, los resultados no siempre son precisos (en las pruebas, «Polideportivo La Verdellada» devolvió «Polideportivo Central»), así que el usuario debe revisar el pin. Si Nominatim falla, se puede colocar el pin a mano. Para un uso real habría que montar un Nominatim propio (`NOMINATIM_URL`) o contratar un servicio comercial.
2. **Teselas del mapa.** También salen de los servidores públicos de OpenStreetMap, con sus propias normas de uso. Sin conexión, el mapa aparece vacío, aunque el resto de la aplicación funciona.

### Estado en memoria

3. **Chat y límites de frecuencia.** Viven en la memoria del proceso del backend, por lo que se pierden al reiniciar y no se comparten entre varias instancias:
   - las salas de Socket.IO;
   - el límite de 10 mensajes por minuto del chat;
   - el límite y la caché de la geocodificación.

   Para escalar a varias instancias harían falta Redis (adaptador de Socket.IO y contadores compartidos) y un balanceador con sesiones persistentes o WebSocket. En producción, el proxy inverso debe reenviar `/socket.io` con las cabeceras `Upgrade` y `Connection`.

### Datos

4. **Eventos antiguos sin coordenadas.** Las coordenadas son opcionales. Los eventos publicados antes del mapa, o sin ubicación, no aparecen en él: salen en la lista «Sin ubicación en el mapa» y su ficha no tiene sección Ubicación. Existe una migración opcional que los geocodifica (`cd backend && npm run migrar:coordenadas -- --simular` para ver qué haría). Los que Nominatim no encuentra quedan como están.
5. **Topes de resultados.**
   - **Calendario**: `GET /api/users/me/calendario` devuelve como máximo 500 eventos por cuadrícula mensual y **no avisa** si hay más. Es un límite holgado para un uso normal, pero sería mejor paginar o indicar el recorte.
   - **Vista mapa**: carga como máximo 200 eventos (4 páginas de 50). En este caso sí se avisa: la nota «X de Y eventos aparecen en el mapa» indica cuántos se muestran.

### Búsqueda

6. **La búsqueda no ignora las tildes.** `pádel` encuentra los eventos de pádel, pero `padel` no encuentra ninguno. Sí ignora mayúsculas y minúsculas. Se resolvería con una *collation* de MongoDB o un índice de texto.
7. **Filtro de fecha en UTC.** El filtro «Fecha» del tablón toma el día completo en UTC.
   - En invierno, Canarias está en UTC+0 y no hay diferencia.
   - En verano (UTC+1), un evento entre las 00:00 y la 01:00 hora local aparece al filtrar por el día anterior. Comprobado con un evento el 15/07/2027 a las 00:30, que salía al filtrar por el 14/07.

   El calendario del perfil no tiene este problema, porque calcula los días en la zona horaria del navegador.

### Sesión y cuentas

8. **Sesión.** El JWT dura 24 h, se guarda en `localStorage` y no hay renovación automática: al caducar hay que volver a entrar.
   - Hasta que el usuario hace algo, la cabecera sigue mostrando la sesión aunque el token ya haya caducado.
   - El aviso del interceptor solo aparece cuando es el servidor quien rechaza el token. Si la caducidad la detecta el navegador, el usuario va al login sin mensaje, o con «Inicia sesión para apuntarte a un evento.» si pulsó Apuntarme.
9. **Gestión de la cuenta.** No hay recuperación de contraseña ni verificación del email. Tampoco se pueden cambiar el email o la contraseña, ni borrar la cuenta: el perfil solo edita nombre, nivel, deportes y zona.
10. **Las preferencias del perfil no se usan.** El nivel, los deportes favoritos y la zona se guardan y se editan, pero no filtran ni recomiendan eventos. La bienvenida dice «Dinos a qué juegas y cuál es tu nivel para encontrar eventos que se ajusten a ti», pero hoy esa información no tiene efecto. Una mejora natural sería usarlas como filtros por defecto del tablón o para ordenar los resultados.

### Contenido y demostración

11. **El seed no incluye eventos pasados ni cancelados.** Hay que generarlos con las recetas de 4.12 y 4.21. Además, como las fechas son relativas al momento de ejecutar el seed, «Pádel madrugador» (mañana a las 08:00) pasa a finalizado al día siguiente: conviene volver a ejecutar `npm run seed` antes de cada demostración.
12. **Detalles de interfaz.**
    - En un evento cancelado sin mensajes, el chat (de solo lectura) muestra «Sé el primero en escribir», aunque no se puede escribir.
    - Una fecha mal formada escrita a mano en la URL del tablón muestra un error genérico («Los datos enviados no son válidos») en lugar de ignorar el filtro.
13. **Sin notificaciones ni moderación.** Si un evento se cancela, los inscritos lo ven en la ficha, en su perfil y en el chat, pero no reciben ningún aviso por email ni notificación. Tampoco hay un rol de administrador para moderar eventos o mensajes.
14. **Restos sin uso.** El modelo de eventos conserva un campo `comentarios` sin endpoint ni interfaz, de una versión anterior. El chat cumple esa función.
15. **Documentación desactualizada.** La sección «Integración continua» del `README.md` solo describe tres trabajos. No menciona el de Playwright ni la subida de cobertura a Codecov, que sí están en el workflow (ver apartado 7).
