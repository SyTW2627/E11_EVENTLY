# Auditoría técnica de Evently (estado de `develop` a 30/11/2026)

Revisión completa del repositorio (frontend Angular 21, backend Express 5 + Mongoose 9, tests y CI) hecha **antes** de los cambios de conexión real front ↔ back y de mejora de UI/UX. Commit de partida: `5e894d6` (merge del PR #50).

Leyenda de estado: ✅ conectado y funcionando · ⚠️ conectado con fallos · ❌ mock, sin conectar o sin implementar.

## 1. Rutas y pantallas del frontend

Todas las rutas cuelgan de `MainLayoutComponent` (cabecera + pie). Ninguna usa *lazy loading*: todos los componentes se importan de forma estática en `app.routes.ts`.

| Ruta | Componente | Guard | Servicios que usa | Estado |
| --- | --- | --- | --- | --- |
| `/` | redirección a `/login` | — | — | ⚠️ un usuario con sesión también acaba en el login |
| `/login` | `features/auth/login/LoginComponent` | ninguno | `AuthService` (URL fija `http://localhost:3000/api/auth`) | ⚠️ funciona, pero sin `RouterLink` importado: el enlace «Regístrate gratis» no navega; errores con `alert()`; enlace «¿La has olvidado?» a `#` sin funcionalidad |
| `/registro` | `registro/RegistroComponent` (fuera de `features/`) | ninguno | `AuthService` | ⚠️ no pide nombre (el backend lo genera a partir del email); errores con `alert()` |
| `/onboarding` | `features/auth/onboarding/OnboardingComponent` | `authGuard` | — | ⚠️ estático; promete un «chat interno» que no existe |
| `/tablon` | `pages/event-board/EventBoardComponent` | `authGuard` | `ApiService` → `GET /api/events`, `POST/DELETE /api/events/:id/inscripcion` | ⚠️ ver matriz (sin paginación, «inscrito» no se deriva de los datos) |
| `/publicar` | `features/events/event-publish/EventPublishComponent` | `authGuard` | ninguno | ❌ el `onSubmit` solo hace `console.log` |
| `/perfil` | `features/user/profile/ProfileComponent` | `authGuard` | `ApiService` → `PUT /api/users/profile` | ❌ el endpoint no existe; los campos (apellidos, teléfono, biografía, foto) no existen en el modelo |
| `/usuarios` | `features/admin/user-provisioning/UserProvisioningComponent` | `authGuard` | ninguno | ❌ tabla con 4 usuarios *hardcodeados*; no hay rol administrador ni endpoint |
| `**` | — | — | — | ❌ no hay página 404: cualquier ruta desconocida muestra el layout vacío |

Componentes compartidos: `EventCardComponent` (tarjeta de evento con barra de ocupación), `Header`, `Footer`. Los módulos `CoreModule`, `SharedModule`, `AuthModule`, `EventosModule` y `LayoutModule` están vacíos (código muerto: la app es *standalone*).

## 2. Endpoints del backend

Prefijo `/api`. Todas las respuestas de error pasan por `middlewares/gestorErrores.js` con la forma `{ mensaje, detalles? }`, **salvo** el middleware de token, que responde `{ message }` en inglés-español mezclado.

| Método | Ruta | Auth | Validación | Modelo | Respuesta |
| --- | --- | --- | --- | --- | --- |
| GET | `/ping` | no | — | — | 200 `{ status, message }` |
| POST | `/auth/register` | no | password ≥ 6; email único (409); resto por Mongoose (400) | Usuario | 201 `{ mensaje, message, token, usuario }` |
| POST | `/auth/login` | no | email y password obligatorios (400); credenciales (401) | Usuario | 200 `{ mensaje, message, token, usuario }` |
| GET | `/events` | **sí** | `page`, `limit` (≤ 50), `disciplina` (enum), `zona` (regex escapada), `fecha` (YYYY-MM-DD) | Evento | 200 `{ eventos, paginacion }` |
| GET | `/events/:id` | sí | id ObjectId (400), existe (404) | Evento | 200 `{ evento }` (comentarios solo si estás inscrito) |
| POST | `/events` | sí | campos permitidos + validaciones Mongoose | Evento | 201 `{ mensaje, evento }`; el organizador queda inscrito |
| PUT | `/events/:id` | sí | solo organizador (403); no cancelado ni terminado (409); aforoMax ≥ inscritos (409) | Evento | 200 `{ mensaje, evento }` |
| DELETE | `/events/:id` | sí | solo organizador (403); ya cancelado (409) | Evento | 200; **no borra**, marca `estado: 'cancelado'` |
| POST | `/events/:id/inscripcion` | sí | atómico con `findOneAndUpdate` (activo, no terminado, no inscrito, plazas) → 409 con causa | Evento | 201 `{ mensaje, evento }` |
| DELETE | `/events/:id/inscripcion` | sí | cancelado/terminado (409), organizador (409), no inscrito (409) | Evento | 200 `{ mensaje, evento }` |

Middleware de auth (`verificarToken`, definido **dentro** de `routes/events.routes.js`):
- Sin cabecera → 401. Token inválido o **caducado → 400** (debería ser 401 para que el cliente cierre la sesión).
- Usa `process.env.JWT_SECRET || 'secreto_temporal_evently_2026'` (el secreto por defecto está repetido en 2 ficheros y no figura en `.env.example`).

## 3. Matriz de conexión pantalla ↔ API

| Pantalla / acción | Endpoint que debería usar | Estado actual |
| --- | --- | --- |
| Registrarse | `POST /auth/register` | ✅ (URL absoluta *hardcodeada* en `AuthService`) |
| Iniciar sesión | `POST /auth/login` | ✅ (idem) |
| Mantener sesión / saber quién soy | `GET /users/me` | ❌ no existe; el front solo guarda el token. Avatar «CR» fijo en cabecera y perfil |
| Cerrar sesión | local | ⚠️ la cabecera borra `localStorage` a mano en lugar de usar `AuthService.logout()` |
| Listar eventos | `GET /events` | ✅ |
| Buscar por texto / filtrar por nivel | `GET /events?q=&nivel=` | ❌ el backend no lo soporta y el front no lo ofrece |
| Filtrar por deporte, zona y fecha | `GET /events?disciplina=&zona=&fecha=` | ✅ |
| Paginación | `GET /events?page=` | ❌ el front pide siempre la página 1 (10 eventos) e ignora `paginacion` |
| Ver detalle de un evento | `GET /events/:id` | ❌ no hay pantalla de detalle |
| Inscribirse / darse de baja | `POST/DELETE /events/:id/inscripcion` | ⚠️ funciona, pero el estado «inscrito» vive en un mapa en memoria: al recargar desaparece y el organizador ve «Apuntarme» en su propio evento |
| Publicar evento | `POST /events` | ❌ formulario sin enviar; además sus campos no coinciden con el modelo (ver §5) |
| Editar evento | `PUT /events/:id` | ❌ sin pantalla |
| Cancelar evento | `DELETE /events/:id` | ❌ sin pantalla |
| Ver / editar perfil | `GET/PUT /users/me` | ❌ llama a `PUT /users/profile`, que no existe (404) |
| Mis eventos creados | `GET /users/me/eventos` | ❌ no existe ni en front ni en back |
| Mis inscripciones | `GET /users/me/inscripciones` | ❌ no existe ni en front ni en back |
| Gestión de usuarios (admin) | — | ❌ datos mock; fuera del alcance (no hay rol administrador) |

## 4. Endpoints sin uso en el front y funciones del front sin endpoint

**Endpoints que el front no usa:** `GET /events/:id`, `POST /events`, `PUT /events/:id`, `DELETE /events/:id`.

**Funciones del front sin endpoint:** `PUT /users/profile` (perfil), subida de foto de perfil, «¿Has olvidado la contraseña?», gestión de usuarios (admin), chat interno citado en el onboarding.

## 5. Bugs, TODOs, código muerto e incoherencias

### Bugs
1. **Publicar evento no hace nada** (`event-publish.ts`: `console.log` + comentario «en el futuro»).
2. **Perfil roto**: `PUT /api/users/profile` → 404.
3. **Formulario de publicar incoherente con el modelo**: usa `deporte`, `fecha` (solo día, sin hora ni fin), `ubicacion` (texto, el modelo pide `{ instalacion, zona }`), `maxParticipantes` (el modelo pide `aforoMin` y `aforoMax`) y ofrece `voley` (el enum es `voley-playa`; faltan `futbol-sala`).
4. **El organizador ve «Apuntarme» en su propio evento** y el estado inscrito no sobrevive a una recarga (no se deriva de `evento.inscritos`).
5. **Login: el enlace «Regístrate gratis» no funciona** (`routerLink` sin importar `RouterLink`).
6. **Token caducado → 400** en lugar de 401; el front tampoco reacciona a ningún 401: el usuario se queda con una sesión muerta y errores genéricos.
7. **El guard solo comprueba que exista un token**, no que siga vigente (`exp`).
8. **Inputs del tablón sin borde visible** (Tailwind sin estilos de formulario) y sin `for`/`id` en los `label`.
9. `index.html` con `lang="en"` y título «AppDeportes».
10. Registro con email duplicado en carrera: el índice único lanza `E11000` y el gestor de errores responde **500** en lugar de 409.
11. Las rutas desconocidas de la API devuelven el HTML por defecto de Express en lugar de JSON.
12. El listado incluye eventos activos **ya terminados** (solo filtra por `estado`).

### URLs *hardcodeadas* y configuración
- `services/auth/auth.ts`: `http://localhost:3000/api/auth` (se salta el proxy de desarrollo y no funcionaría en producción).
- `ApiService` usa `/api` sin fichero de entorno; no existen `environment.ts`.
- Secreto JWT por defecto repetido en `auth.service.js` y `events.routes.js`; `JWT_SECRET`, expiración y orígenes CORS no están en `.env.example`.
- CORS abierto a cualquier origen (`cors()` sin opciones).

### Código muerto y TODOs
- Módulos Angular vacíos: `core-module.ts`, `shared-module.ts`, `features/auth/auth-module.ts`, `features/eventos/eventos-module.ts`, `layout/layout-module.ts`.
- Carpetas `features/events` y `features/eventos` duplicadas; `registro/` y `pages/` fuera de la estructura `features/`.
- `.gitkeep` en carpetas del backend que ya tienen ficheros.
- `App.title` sin uso; `console.log` de respuestas de login/registro (incluyen el token) en consola.
- `docs/contrato-api.md` describe un contrato antiguo (`aforo_minimo`, `evento_id`, `solo_plazas_libres`…) que ya no coincide con la API real.

### Incoherencias de modelos / DTOs
- El front no tiene interfaces compartidas: `Evento` está declarada dentro de `event-board.ts`; los servicios usan `any`.
- El backend responde `mensaje` y `message` en auth, `{ message }` en el middleware de token y `{ mensaje }` en el resto.
- El perfil del front (apellidos, teléfono, biografía, foto) no existe en el modelo `Usuario` (nombre, email, nivel, preferencias.disciplinas, preferencias.zona).
- El token lleva `id`, pero el servicio de eventos busca al usuario por `email`.

### Manejo de errores
- `alert()` en login, registro y perfil; sin estados de carga ni botones deshabilitados al enviar.
- Sin interceptor de errores: 401/403/404/409/500 y errores de red no se tratan de forma común.

## 6. Estado de la autenticación

| Aspecto | Estado |
| --- | --- |
| Registro | ✅ real contra MongoDB con bcrypt (SCRUM-68). Nombre opcional. |
| Login | ✅ compara hash; 401 con credenciales incorrectas. |
| JWT | ✅ firmado con 24 h de caducidad; payload `{ usuario: { id, email, rol } }`. Secreto por defecto en código si falta `JWT_SECRET`. |
| Almacenamiento | `localStorage['auth_token']`; el usuario no se guarda. |
| Interceptor | ✅ añade `Authorization: Bearer` a **todas** las peticiones (incluidas las de terceros). |
| Guards | ⚠️ solo `authGuard` (existencia del token, sin caducidad). No hay guard de invitado: con sesión se puede volver a `/login` y `/registro`. |
| Expiración | ❌ no se detecta ni en el guard ni ante un 401/400 del backend. |
| Logout | ⚠️ duplicado en `Header` con `localStorage.removeItem` directo. |
| Rutas protegidas (back) | Todas las de `/events`; ninguna de usuario porque no existen. |

## 7. Tests y CI

| Suite | Herramienta | Resultado en `develop` |
| --- | --- | --- |
| Frontend | Vitest (`ng test`) | ✅ 16 ficheros, 66 tests |
| Backend | Jest + Supertest (servicios *mockeados*) | ✅ 3 suites, 17 tests |
| E2E | Playwright | ❌ **2 ✓, 9 ✗, 1 saltado**: los ayudantes E2E insertaban usuarios con un hash aleatorio, que dejó de servir cuando el login empezó a comprobar la contraseña (SCRUM-68). Corregido en el primer commit de `feature/conexion-api-base` (12 ✓). |

**CI (`.github/workflows/main.yml`)**: solo tiene el job *Instalación y build*. El job **`tests-frontend` (SCRUM-81, PR #46) no llegó a `develop`**: el PR #46 se fusionó sobre `feature/SCRUM-80-github-actions-base` 20 s *después* de que esa rama se fusionara en `develop` (PR #45). No hay job de tests de backend ni de E2E. Además, el paso «Instalar dependencias de la raíz» ya no es necesario para el backend desde el PR #50 (las dependencias están en `backend/package.json`).

## 8. Prioridades y plan

| Prioridad | Trabajo | Rama |
| --- | --- | --- |
| P0 | Arreglar E2E de línea base | `feature/conexion-api-base` |
| P0 | Entornos, servicios tipados, interceptores (JWT y errores), guards, 401 en token caducado | `feature/conexion-api-base` |
| P0 | Endpoints que faltan: `/users/me` (GET/PUT), mis eventos, mis inscripciones; búsqueda `q` y `nivel`; listado público | `feature/conexion-api-base` |
| P0 | Restaurar `tests-frontend` en la CI y añadir `tests-backend` | `feature/conexion-api-base` |
| P1 | Publicar, detalle, editar, cancelar, inscripción derivada de los datos, perfil real, 404 | `feature/flujo-eventos-inscripciones` |
| P1 | Seed de demo (`npm run seed`), `.env.example`, CORS, 409 en duplicados, 404 JSON | `feature/conexion-api-base` |
| P2 | Sistema de diseño y componentes reutilizables, accesibilidad, responsive, *lazy loading* | `feature/mejora-ui-ux` |
| P2 | E2E de los flujos completos, README | `test/flujos-e2e-completos` |
