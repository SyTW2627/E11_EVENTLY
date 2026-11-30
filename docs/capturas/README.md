# Capturas de pantalla

- `antes/`: estado de `develop` antes de conectar el frontend con la API y de la mejora de UI/UX (commit `5e894d6`).
- `despues/`: estado tras los PR de conexión, flujos y UI/UX, con los datos de demo (`npm run seed`).

Cada pantalla tiene versión `-escritorio` (1280×800) y `-movil` (390×844). Las de `despues/` se regeneran con:

```bash
docker compose up -d
cd backend && npm run seed && npm run dev    # terminal 1
cd frontend && npm start                     # terminal 2
node scripts/capturas.mjs                    # desde la raíz
```
