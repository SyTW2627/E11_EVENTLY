# Grupo E11 - Plataforma de encuentros deportivos amateur

Plataforma web para organizar encuentros deportivos amateur, desarrollada con el stack MEAN (MongoDB, Express, Angular y Node.js) para la asignatura Sistemas y Tecnologías Web (ULL).

## Estructura del repositorio

```
backend/              API REST con Node.js + Express
  src/config/         Configuración (entorno y conexión a MongoDB)
  src/controllers/    Controladores
  src/middlewares/    Middlewares
  src/models/         Modelos de Mongoose
  src/routes/         Rutas
  src/services/       Lógica de negocio
  src/utils/          Utilidades
  src/app.js          Instancia de Express
  src/server.js       Arranque: conecta a la BD y escucha
  scripts/seed.js     Datos de demo (npm run seed)
  tests/              Tests unitarios (Jest + Supertest)
frontend/             Aplicación Angular 21 (standalone, signals, Tailwind)
  src/app/core/       Modelos, servicios, interceptores, guards y utilidades
  src/app/features/   Pantallas (auth, eventos, perfil, 404)
  src/app/shared/     Componentes reutilizables (iconos, logo, ilustraciones, avisos, diálogo)
  public/brand/       Logotipo (logo.svg, logo-mark.svg, logo-mono.svg); favicons y manifest en public/
  src/environments/   URL de la API por entorno
e2e/                  Tests End-to-End (Playwright)
scripts/capturas.mjs          Capturas de pantalla con Playwright
scripts/generar-marca.mjs     Favicons, iconos del manifest e imagen Open Graph a partir del logo
scripts/catalogo-iconos.mjs   Láminas del set de iconos y del logo para la guía de estilos
docs/                 Auditoría, contrato de la API, guía de estilos (con identidad visual) y capturas
docker/mongo-init/    Script de inicialización de MongoDB
docker-compose.yml    MongoDB local
.env.example          Plantilla de variables de entorno
```

## Requisitos

- Node.js 24 LTS (npm incluido)
- Docker y Docker Compose (Docker Desktop en macOS y Windows)

## Puesta en marcha

Resumen: `cp .env.example .env` → `docker compose up -d` → `cd backend && npm install && npm run seed && npm run dev` → `cd frontend && npm install && npm start` → http://localhost:4200

### 1. Variables de entorno

Hay un único `.env` en la raíz del repositorio. Lo leen tanto `docker compose` como el backend.

```bash
cp .env.example .env
```

Cambia en `.env` las contraseñas `MONGO_ROOT_PASSWORD` y `MONGO_APP_PASSWORD`, y pon la misma contraseña de aplicación en `MONGO_URI`. Por ejemplo, puedes generar contraseñas con `openssl rand -hex 24`. El fichero `.env` no se sube nunca al repositorio.

### 2. MongoDB

```bash
docker compose up -d
```

Levanta MongoDB 7, accesible solo desde `localhost:27017` y con autenticación activada. En el primer arranque, el script `docker/mongo-init/01-create-app-user.js` crea el usuario `MONGO_APP_USER` con rol `readWrite` únicamente sobre la base `MONGO_DB_NAME`. La aplicación se conecta con ese usuario, no con root.

- Ver el estado: `docker compose ps`
- Parar: `docker compose down`
- Borrar también los datos: `docker compose down -v`. Al volver a levantarlo, el script de inicialización se ejecuta de nuevo, lo que es necesario si cambias las credenciales en `.env`.

### 3. Backend

```bash
cd backend
npm install
npm run dev     # desarrollo, con recarga automática (nodemon)
npm start       # sin recarga
```

Si la conexión es correcta, el log muestra:

```
[db] Conectado a MongoDB en localhost:27017, base 'e11_encuentros', autenticado como 'e11_app' (authSource 'e11_encuentros')
[server] Servidor escuchando en el puerto 3000 (development)
```

Si MongoDB no está disponible o las credenciales son incorrectas, el backend muestra el error y termina con código 1.

### 4. Variables de entorno del backend

Además de las de MongoDB, el `.env` admite:

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `PORT` | `3000` | Puerto de la API |
| `NODE_ENV` | `development` | En `production` exige `JWT_SECRET` |
| `JWT_SECRET` | secreto temporal (solo desarrollo) | Firma de los tokens. Genera uno con `openssl rand -hex 32` |
| `JWT_EXPIRES_IN` | `24h` | Caducidad de la sesión |
| `CORS_ORIGINS` | `http://localhost:4200` | Orígenes permitidos, separados por comas |
| `SEED_PASSWORD` | `evently-demo` | Contraseña de los usuarios de demo |
| `NOMINATIM_URL` | `https://nominatim.openstreetmap.org` | Servidor de geocodificación (se puede apuntar a uno propio) |
| `NOMINATIM_USER_AGENT` | `Evently/0.1 (...)` | User-Agent que identifica a la aplicación ante Nominatim (obligatorio según su política) |

### 5. Datos de demo (opcional)

```bash
cd backend
npm run seed            # crea 4 usuarios @demo.evently.test y 9 eventos (idempotente)
npm run seed:limpiar    # borra solo los datos de demo
npm run migrar:coordenadas -- --simular   # opcional: geocodifica eventos antiguos sin coordenadas
```

Usuarios: `lucia@`, `ivan@`, `marta@` y `carlos@demo.evently.test`, con contraseña `evently-demo`. Son independientes de los datos de los tests E2E (`e2e-...@example.test` y títulos `[E2E]`).

### 6. Frontend

```bash
cd frontend
npm install
npm start               # http://localhost:4200
npm run build           # build de producción en dist/
```

En desarrollo, `proxy.conf.json` reenvía `/api` al backend (`http://localhost:3000`), así que no hace falta CORS. La URL de la API se configura en `src/environments/environment*.ts` (`apiUrl`); en producción se espera la API bajo `/api` en el mismo dominio.

### Mapa y geolocalización

- **Teselas**: OpenStreetMap con [Leaflet](https://leafletjs.com) (sin API key). La atribución «© Colaboradores de OpenStreetMap» debe quedar siempre visible.
- **Coordenadas**: `ubicacion.coordenadas` es un punto GeoJSON opcional (`{ type: 'Point', coordinates: [lng, lat] }`) con índice `2dsphere`. Los eventos sin coordenadas siguen funcionando: el mapa los ignora y la ficha muestra solo la dirección. Para quitarlas al editar se envía `coordenadas: null`.
- **Geocodificación**: el navegador nunca llama a Nominatim; lo hace el backend (`GET /api/geocode`) con una cola de 1 petición/segundo, `User-Agent` propio y caché de 24 h, como pide la [política de uso de Nominatim](https://operations.osmfoundation.org/policies/nominatim/). Para un uso intensivo hay que montar un Nominatim propio (`NOMINATIM_URL`).

## Tests

| Suite | Comando | Necesita |
| --- | --- | --- |
| Backend (Jest + Supertest) | `cd backend && npm test` | nada: servicios simulados y, para el chat, una MongoDB en memoria (`mongodb-memory-server` descarga el binario la primera vez) |
| Frontend (Vitest) | `cd frontend && npx ng test --watch=false` | nada |
| E2E (Playwright) | `npm install && npx playwright install chromium && npm run test:e2e` (en la raíz) | MongoDB en marcha |

Los E2E arrancan el backend y el frontend si no están ya levantados, crean datos marcados (`[E2E]`, `e2e-...@example.test`) y los borran al terminar. `npm run test:e2e:report` abre el informe HTML.

## API

Prefijo `/api`. Errores siempre con la forma `{ "mensaje": "...", "detalles": { "campo": "..." } }`. Detalle del contrato de eventos en [`docs/api-eventos.md`](docs/api-eventos.md).

| Método | Ruta | Sesión | Descripción |
| --- | --- | --- | --- |
| GET | `/ping` | no | Comprobación de estado |
| GET | `/geocode?q=` | sí | Busca una dirección con Nominatim → `{ resultados: [{ nombre, lat, lng }] }`. 400 si `q` tiene menos de 3 caracteres, 429 si se superan 30 búsquedas/minuto, 502/504 si Nominatim falla |
| POST | `/auth/register` | no | Registro (`nombre`, `email`, `password` ≥ 6). 201 con `{ token, usuario }`; 409 si el email existe |
| POST | `/auth/login` | no | Inicio de sesión. 200 con `{ token, usuario }`; 401 con credenciales incorrectas |
| GET | `/events` | opcional | Eventos activos y no terminados. Query: `page`, `limit`, `q`, `disciplina`, `nivel`, `zona`, `fecha` |
| GET | `/events/:id` | opcional | Detalle (comentarios solo para inscritos) |
| POST | `/events` | sí | Publicar; el organizador queda inscrito y ocupa una plaza |
| PUT | `/events/:id` | sí (organizador) | Edición parcial; 403 si no eres el organizador |
| DELETE | `/events/:id` | sí (organizador) | Cancela el evento (no lo borra) |
| POST | `/events/:id/inscripcion` | sí | Inscripción con control de aforo atómico; 409 si está completo, terminado, cancelado o ya inscrito |
| DELETE | `/events/:id/inscripcion` | sí | Baja; libera la plaza (el organizador no puede darse de baja) |
| GET | `/events/:id/mensajes` | sí (organizador o inscrito) | Chat: mensajes de más reciente a más antiguo. Query: `antes` (id del mensaje, cursor) y `limite` (20 por defecto, máx. 50). Respuesta `{ mensajes, hayMas, cursor, soloLectura, motivoSoloLectura, rol }`; 403 si no participas |
| POST | `/events/:id/mensajes` | sí (organizador o inscrito) | Publicar `{ texto }` (1-500 caracteres). 201; 400 si no es válido, 409 si el evento está cancelado o terminado, 429 (con `Retry-After`) a partir de 10 mensajes/minuto |
| DELETE | `/events/:id/mensajes/:mensajeId` | sí | Borrado lógico: el autor los suyos y el organizador cualquiera; 403 si no puedes, 404 si no existe |
| GET | `/users/me` | sí | Perfil del usuario de la sesión |
| PUT | `/users/me` | sí | Editar `nombre`, `nivel` y `preferencias` (`disciplinas`, `zona`) |
| GET | `/users/me/eventos` | sí | Eventos que organizo (incluye cancelados y terminados) |
| GET | `/users/me/inscripciones` | sí | Eventos en los que participo sin ser el organizador |
| GET | `/users/me/calendario?mes=YYYY-MM` | sí | Eventos no cancelados que organizo o a los que voy en la cuadrícula de ese mes (con su `rol`); 400 si el mes no es válido |

Un token inválido o caducado responde **401**; el frontend cierra la sesión y lleva al login conservando la página.

### Chat en tiempo real

Cada evento tiene un chat en su ficha que solo pueden leer y escribir el organizador y los inscritos; quien no participa ve «Inscríbete para participar en el chat». Los permisos los impone el backend en cada petición.

- **Socket.IO** va en el mismo servidor HTTP y puerto que la API (`backend/src/realtime/chat.socket.js`). El cliente envía su JWT en el *handshake* (`auth.token`) y pide unirse a la sala `evento:<id>` con `chat:unirse`; el servidor comprueba que participa.
- La API REST es la única vía de escritura: tras cada `POST`/`DELETE` el servidor emite `chat:mensaje` o `chat:borrado` a la sala. Al darse de baja se saca al usuario de la sala (`chat:expulsado`) y al cancelar se avisa de que el chat pasa a solo lectura (`chat:estado`).
- **CORS**: Socket.IO acepta los mismos orígenes que la API (`CORS_ORIGINS`). En desarrollo el proxy de Angular reenvía `/socket.io` con WebSocket (`frontend/proxy.conf.json`); en producción, el proxy inverso debe reenviar `/socket.io` con las cabeceras `Upgrade`/`Connection`.
- **Si no hay WebSocket**, Socket.IO usa *long-polling*; si tampoco conecta, el chat consulta la API cada 5 s y muestra «Reconectando…».
- Límites: textos de 1 a 500 caracteres saneados (sin caracteres de control ni bidireccionales) y nunca interpretados como HTML; 10 mensajes por minuto y usuario. El límite y las salas viven en memoria: con varias instancias del backend habría que usar Redis (adaptador de Socket.IO y contador compartido).

## Integración continua (CI)

El workflow `CI` (`.github/workflows/main.yml`) se ejecuta con GitHub Actions:

- **Cuándo**: en cada Pull Request hacia `develop`, `main` o una rama `feature/**` (PR encadenados), en cada push a `develop` y `main`, y manualmente desde la pestaña Actions (botón *Run workflow*).
- **Qué hace** (jobs que se ejecutan en paralelo, todos con Node.js 24 y caché de npm):
  - *Instalación y build*: instala las dependencias con `npm ci` en la raíz, en `backend/` y en `frontend/`, y compila el frontend como prueba de humo.
  - *Tests unitarios (frontend)*: ejecuta `ng test --watch=false` (Vitest con jsdom, sin navegador). El número de tests aparece en el resumen del job y los fallos se anotan en el PR. Para lanzarlos en local: `cd frontend && npx ng test --watch=false`.
  - *Tests unitarios (backend)*: ejecuta `npm run test:ci` (Jest + Supertest con los servicios simulados, sin MongoDB). Para lanzarlos en local: `cd backend && npm test`.
- **Seguridad**: el token del workflow solo tiene permiso de lectura y no se usan secretos. Si llega un commit nuevo a un PR, se cancela la ejecución anterior.

Para ver los resultados, abre la pestaña **Checks** del Pull Request o la pestaña **Actions** del repositorio. También puedes usar la terminal:

```bash
gh run list --workflow CI      # últimas ejecuciones
gh run watch                   # seguir una ejecución en curso
gh run view --log-failed       # ver solo los pasos que han fallado
```

## Convención de ramas y commits

Seguimos Git Flow:

- `main`: versión estable. No se hacen pushes directos: los cambios llegan solo mediante Pull Request desde `develop`, con al menos 1 aprobación.
- `develop`: rama de integración.
- `feature/<descripcion-corta>`: una rama por tarea, creada desde `develop`. Se integra en `develop` mediante Pull Request revisado por otro miembro del grupo.

Los mensajes de commit siguen [Conventional Commits](https://www.conventionalcommits.org/es/) en español, con commits pequeños y atómicos:

- `feat: añade modelo de usuario`
- `fix: corrige validación de fecha del encuentro`
- `docs: documenta arranque de MongoDB`
- `chore: actualiza dependencias`
- `refactor:`, `test:`, `style:` según corresponda
