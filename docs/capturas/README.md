# Capturas de pantalla

- `antes/`: estado de `develop` antes de conectar el frontend con la API y de la mejora de UI/UX (commit `5e894d6`).
- `identidad-visual/antes/`: estado tras los PR de conexión, flujos y primera pasada de UI/UX (#51-#54), justo antes de la segunda ronda de diseño.
- `despues/`: estado actual, con el logotipo, el set de iconos propio, los colores por deporte y las ilustraciones (rama `feature/identidad-visual-iconos`), con los datos de demo (`npm run seed`).

- `oscuro/`: las mismas pantallas con el sistema en modo oscuro (`ESQUEMA=dark node scripts/capturas.mjs docs/capturas/oscuro`).
- `calendario/`: sección «Mi calendario» del perfil en escritorio y móvil, claro y oscuro, más el foco de teclado (`node scripts/capturas-calendario.mjs`, con los datos de demo).

Comparativas útiles de la segunda ronda: `tablon-*`, `detalle-*`, `perfil-*`, `publicar-*`, `login-*` y `404-*`.

Cada pantalla tiene versión `-escritorio` (1280×800) y `-movil` (390×844). Las de `despues/` se regeneran con:

```bash
docker compose up -d
cd backend && npm run seed && npm run dev    # terminal 1
cd frontend && npm start                     # terminal 2
node scripts/capturas.mjs                    # desde la raíz
```

`chat/`: chat de la ficha visto por el organizador, por un inscrito (con un borrador y el contador) y bloqueado para quien no participa, en escritorio y móvil, claro y oscuro (`node scripts/capturas-chat.mjs`, con los datos de demo de `npm run seed`).

`informe/`: las 38 capturas del [informe de funcionalidades](../INFORME-FUNCIONALIDADES.md), numeradas en el orden en que aparecen. Están hechas a 1280×800 (escritorio) y 390×844 (móvil), con los datos de demo de `npm run seed` y siguiendo las recetas del propio informe.
