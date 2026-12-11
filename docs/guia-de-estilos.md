# Guía de estilos y diseño de Evently

Esta guía recoge los valores de diseño de los mockups aprobados y cómo aplicarlos en el frontend Angular. Todos los valores están definidos como variables CSS en `frontend/src/styles/tokens.css`, que se importa desde `frontend/src/styles.scss`.

**Regla general:** en los componentes no se escriben colores, tamaños de letra, radios ni espaciados a mano. Siempre se usa la variable correspondiente (`var(--color-marca)`, `var(--espacio-4)`, etc.). Si falta un valor, se añade primero a `tokens.css` y a esta guía.

## 1. Tokens

### 1.1 Tipografía

Fuente: **Manrope** (pesos 400, 500, 600, 700 y 800), con `system-ui, sans-serif` de reserva.

La fuente se carga desde Google Fonts en `frontend/src/index.html` (con `preconnect` y `display=swap`).

| Uso | Variable de tamaño | Tamaño | Peso |
| --- | --- | --- | --- |
| Título de página | `--texto-titulo-pagina` | 36px | 800 |
| Título de sección | `--texto-titulo-seccion` | 20px | 800 |
| Título de tarjeta | `--texto-titulo-tarjeta` | 19px | 800 |
| Cuerpo | `--texto-cuerpo` | 16px | 400-500 |
| Texto secundario | `--texto-secundario` | 14px | 400-500 |
| Etiquetas | `--texto-etiqueta` | 13px | 700 |

| Variable | Valor |
| --- | --- |
| `--fuente-base` | `'Manrope', system-ui, sans-serif` |
| `--peso-regular` | 400 |
| `--peso-medio` | 500 |
| `--peso-seminegrita` | 600 |
| `--peso-negrita` | 700 |
| `--peso-extranegrita` | 800 |

### 1.2 Colores

| Uso | Variable | Valor |
| --- | --- | --- |
| Marca (verde) | `--color-marca` | `#0B5D3B` |
| Marca en hover | `--color-marca-hover` | `#08432A` |
| Fondo suave de marca 1 | `--color-marca-suave-1` | `#E7EFE9` |
| Fondo suave de marca 2 | `--color-marca-suave-2` | `#DDEBE2` |
| Fondo suave de marca 3 | `--color-marca-suave-3` | `#DFF2E6` |
| Fondo de página | `--color-fondo-pagina` | `#F4F6F2` |
| Superficie / tarjeta | `--color-superficie` | `#FFFFFF` |
| Borde de tarjeta | `--color-borde-tarjeta` | `#DDE3DB` |
| Borde de inputs, selects y botones secundarios | `--color-borde-control` | `#7D8B81` |
| Pista de la barra de ocupación | `--color-pista-ocupacion` | `#E4E9E3` |
| Texto principal | `--color-texto` | `#14201A` |
| Texto fuerte-secundario | `--color-texto-fuerte-secundario` | `#26332B` |
| Texto secundario | `--color-texto-secundario` | `#3F4B44` |
| Texto atenuado | `--color-texto-atenuado` | `#4A564F` |
| Texto sobre fondo de marca | `--color-texto-sobre-marca` | `#FFFFFF` |
| Plazas libres: barra | `--color-libre-barra` | `#1E8A4F` |
| Plazas libres: texto | `--color-libre-texto` | `#0B5D3B` |
| Plazas libres: fondo | `--color-libre-fondo` | `#DFF2E6` |
| Completo: barra | `--color-completo-barra` | `#B42323` |
| Completo: texto | `--color-completo-texto` | `#9E1B1B` |
| Completo: fondo | `--color-completo-fondo` | `#FBE5E5` |

### 1.3 Radios

| Uso | Variable | Valor |
| --- | --- | --- |
| Botones e inputs | `--radio-control` | 12px |
| Tarjetas | `--radio-tarjeta` | 16px |
| Insignias | `--radio-insignia` | 14px |
| Chips de filtro | `--radio-chip` | 22px |

### 1.4 Espaciado

Escala con base de 4px. Para márgenes, rellenos y separaciones (`gap`) se usan solo estos valores.

| Variable | Valor |
| --- | --- |
| `--espacio-1` | 4px |
| `--espacio-2` | 8px |
| `--espacio-3` | 12px |
| `--espacio-4` | 16px |
| `--espacio-5` | 20px |
| `--espacio-6` | 24px |
| `--espacio-7` | 28px |
| `--espacio-8` | 48px |

### 1.5 Accesibilidad

| Uso | Variable | Valor |
| --- | --- | --- |
| Altura mínima de cualquier elemento interactivo | `--altura-min-interactivo` | 44px |
| Contorno de foco | `--foco-contorno` | `3px solid var(--color-marca)` |
| Separación del contorno de foco | `--foco-separacion` | 2px |

## 2. Componentes base

Los ejemplos muestran el HTML y el CSS mínimo. Los nombres de clase son orientativos; lo importante es qué tokens usa cada componente.

### 2.1 Botones

Tres variantes, todas con altura mínima de 44px, radio de 12px y texto de 16px en peso 700.

```html
<button type="button" class="btn btn--primario">Apuntarme</button>
<button type="button" class="btn btn--secundario">Ver detalles</button>
<button type="button" class="btn btn--baja">Darme de baja</button>
```

```css
.btn {
  min-height: var(--altura-min-interactivo);
  padding: 0 var(--espacio-5);
  border-radius: var(--radio-control);
  border: 1px solid transparent;
  font-family: var(--fuente-base);
  font-size: var(--texto-cuerpo);
  font-weight: var(--peso-negrita);
  cursor: pointer;
}

/* Primario: acción principal de la pantalla (solo uno por vista) */
.btn--primario {
  background: var(--color-marca);
  color: var(--color-texto-sobre-marca);
}
.btn--primario:hover {
  background: var(--color-marca-hover);
}

/* Secundario: acciones de apoyo */
.btn--secundario {
  background: var(--color-superficie);
  color: var(--color-texto);
  border-color: var(--color-borde-control);
}
.btn--secundario:hover {
  background: var(--color-marca-suave-1);
}

/* Baja: acciones destructivas (darse de baja de un evento) */
.btn--baja {
  background: var(--color-superficie);
  color: var(--color-completo-texto);
  border-color: var(--color-completo-barra);
}
.btn--baja:hover {
  background: var(--color-completo-fondo);
}
```

### 2.2 Chip de filtro

Botón conmutable con radio de 22px. El estado activo se comunica con `aria-pressed`, no solo con el color.

```html
<button type="button" class="chip" aria-pressed="true">Pádel</button>
<button type="button" class="chip" aria-pressed="false">Fútbol</button>
```

```css
.chip {
  min-height: var(--altura-min-interactivo);
  padding: 0 var(--espacio-4);
  border-radius: var(--radio-chip);
  border: 1px solid var(--color-borde-control);
  background: var(--color-superficie);
  color: var(--color-texto-fuerte-secundario);
  font-family: var(--fuente-base);
  font-size: var(--texto-secundario);
  font-weight: var(--peso-seminegrita);
}
.chip[aria-pressed='true'] {
  background: var(--color-marca);
  border-color: var(--color-marca);
  color: var(--color-texto-sobre-marca);
}
```

### 2.3 Tarjeta de evento

```html
<article class="tarjeta-evento">
  <h3 class="tarjeta-evento__titulo">Pachanga de fútbol 7</h3>
  <p class="tarjeta-evento__meta">Sáb 14 nov · 18:00 · La Laguna</p>
  <!-- insignia de ocupación (2.4) -->
  <button type="button" class="btn btn--primario">Apuntarme</button>
</article>
```

```css
.tarjeta-evento {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-3);
  padding: var(--espacio-5);
  background: var(--color-superficie);
  border: 1px solid var(--color-borde-tarjeta);
  border-radius: var(--radio-tarjeta);
}
.tarjeta-evento__titulo {
  margin: 0;
  font-size: var(--texto-titulo-tarjeta);
  font-weight: var(--peso-extranegrita);
  color: var(--color-texto);
}
.tarjeta-evento__meta {
  margin: 0;
  font-size: var(--texto-secundario);
  color: var(--color-texto-secundario);
}
```

### 2.4 Insignia de ocupación

Siempre se muestran **texto y barra** juntos. El texto dice el estado ("3 plazas libres", "Completo") y la barra muestra la proporción ocupada.

```html
<div class="ocupacion ocupacion--libre">
  <span class="insignia">3 plazas libres</span>
  <div class="barra" role="progressbar" aria-label="Ocupación" aria-valuemin="0"
       aria-valuemax="14" aria-valuenow="11">
    <div class="barra__relleno" style="width: 78%"></div>
  </div>
</div>

<div class="ocupacion ocupacion--completo">
  <span class="insignia">Completo</span>
  <div class="barra" role="progressbar" aria-label="Ocupación" aria-valuemin="0"
       aria-valuemax="14" aria-valuenow="14">
    <div class="barra__relleno" style="width: 100%"></div>
  </div>
</div>
```

```css
.ocupacion {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-2);
}
.insignia {
  align-self: flex-start;
  padding: var(--espacio-1) var(--espacio-3);
  border-radius: var(--radio-insignia);
  font-size: var(--texto-etiqueta);
  font-weight: var(--peso-negrita);
}
.barra {
  height: var(--espacio-2);
  border-radius: var(--espacio-1);
  background: var(--color-pista-ocupacion);
  overflow: hidden;
}
.barra__relleno {
  height: 100%;
}

.ocupacion--libre .insignia {
  background: var(--color-libre-fondo);
  color: var(--color-libre-texto);
}
.ocupacion--libre .barra__relleno {
  background: var(--color-libre-barra);
}

.ocupacion--completo .insignia {
  background: var(--color-completo-fondo);
  color: var(--color-completo-texto);
}
.ocupacion--completo .barra__relleno {
  background: var(--color-completo-barra);
}
```

### 2.5 Input y select

Cada campo lleva una etiqueta `<label>` visible asociada con `for`/`id`. No se usa el `placeholder` como sustituto de la etiqueta.

```html
<label class="campo">
  <span class="campo__etiqueta">Zona</span>
  <input class="control" type="text" name="zona" />
</label>

<label class="campo">
  <span class="campo__etiqueta">Nivel</span>
  <select class="control" name="nivel">
    <option value="principiante">Principiante</option>
    <option value="intermedio">Intermedio</option>
    <option value="avanzado">Avanzado</option>
  </select>
</label>
```

```css
.campo {
  display: flex;
  flex-direction: column;
  gap: var(--espacio-2);
}
.campo__etiqueta {
  font-size: var(--texto-etiqueta);
  font-weight: var(--peso-negrita);
  color: var(--color-texto-fuerte-secundario);
}
.control {
  min-height: var(--altura-min-interactivo);
  padding: 0 var(--espacio-3);
  border: 1px solid var(--color-borde-control);
  border-radius: var(--radio-control);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-family: var(--fuente-base);
  font-size: var(--texto-cuerpo);
}
```

### 2.6 Calendario mensual

`<app-calendar>` (`shared/components/calendario`) es un componente propio, sin librerías. Se usa en la
sección «Mi calendario» del perfil.

- **Cuadrícula**: 7 columnas de lunes a domingo (cabecera `L M X J V S D` con el nombre completo para
  lectores de pantalla). Los días de relleno del mes anterior y del siguiente usan
  `--color-superficie-hundida` y el número en `--color-texto-atenuado`. Hoy lleva el número en un círculo
  `--color-marca`; el día seleccionado, un borde interior de 2 px del mismo color.
- **Eventos del día**: hasta 2 etiquetas con hora y título truncado, ordenadas por hora, y «+N más».
  Dos estilos que **no dependen solo del color**:

  | Rol | Etiqueta | Icono | Móvil |
  | --- | --- | --- | --- |
  | Organizador | relleno con el fondo del deporte | `organizador` (bandera) | cuadrado relleno |
  | Inscrito | borde discontinuo, sin relleno | `check` | círculo con borde |

  La leyenda está siempre visible encima de la cuadrícula.
- **Detalle del día** (`<app-calendario-dia>`): fecha completa como título y una fila por evento con el
  borde izquierdo del color del deporte, icono del deporte, enlace a la ficha, horario, lugar e insignia
  del rol (`insignia--organizador` / `insignia--inscrito`).
- **Accesibilidad**: `role="grid"` etiquetado por el título del mes, `gridcell` con nombre completo
  («martes, 15 de diciembre de 2026, 2 eventos»), `aria-current="date"` en hoy, `aria-selected` en el día
  elegido y foco itinerante (un único `tabindex="0"`). Teclado: flechas ±1 día / ±1 semana, Inicio/Fin,
  RePág/AvPág para cambiar de mes y Enter o Espacio para abrir el detalle. El cambio de mes y el número
  de eventos se anuncian en una región `aria-live="polite"`.
- **Responsive**: por debajo de 640 px las celdas se compactan (56 px), los eventos pasan a puntos de
  9 px con la forma de su rol y el detalle queda debajo de la cuadrícula.
- **Iconos nuevos**: `chevron-izquierda`, `chevron-derecha` y `hoy`, con el mismo trazo de 2 px que el
  resto del set.

## 3. Reglas de accesibilidad

1. **El estado de ocupación nunca se indica solo con color.** Siempre aparecen juntos el texto ("N plazas libres" / "Completo") y la barra. La barra lleva `role="progressbar"` con sus valores `aria-*`.
2. **Contraste mínimo de 4.5:1 para el texto** (3:1 para texto grande: 24px o más, o 19px o más en negrita). Antes de añadir una combinación nueva de texto y fondo, se calcula su ratio y se añade a la tabla de la sección 4.
3. **Foco visible.** Ningún elemento interactivo elimina el contorno de foco sin sustituirlo. Regla global recomendada:

   ```css
   :focus-visible {
     outline: var(--foco-contorno);
     outline-offset: var(--foco-separacion);
   }
   ```

4. **Altura mínima de 44px** en botones, chips, inputs, selects y enlaces que actúen como botón.
5. Los estados de los controles (chip activo, campo con error) se exponen también con atributos ARIA o texto, no solo con color.

## 4. Ratios de contraste

Calculados con la fórmula de luminancia relativa de WCAG 2.1.

### 4.1 Texto sobre fondo (mínimo 4.5:1)

| Texto | Fondo | Ratio | Cumple 4.5:1 |
| --- | --- | --- | --- |
| `#14201A` texto principal | `#FFFFFF` superficie | 16.78 | Sí |
| `#14201A` texto principal | `#F4F6F2` página | 15.43 | Sí |
| `#14201A` texto principal | `#E7EFE9` marca suave 1 | 14.32 | Sí |
| `#14201A` texto principal | `#DDEBE2` marca suave 2 | 13.63 | Sí |
| `#26332B` fuerte-secundario | `#FFFFFF` superficie | 13.20 | Sí |
| `#26332B` fuerte-secundario | `#F4F6F2` página | 12.14 | Sí |
| `#3F4B44` secundario | `#FFFFFF` superficie | 9.13 | Sí |
| `#3F4B44` secundario | `#F4F6F2` página | 8.39 | Sí |
| `#3F4B44` secundario | `#E7EFE9` marca suave 1 | 7.79 | Sí |
| `#4A564F` atenuado | `#FFFFFF` superficie | 7.68 | Sí |
| `#4A564F` atenuado | `#F4F6F2` página | 7.06 | Sí |
| `#0B5D3B` marca | `#FFFFFF` superficie | 7.95 | Sí |
| `#0B5D3B` marca | `#F4F6F2` página | 7.31 | Sí |
| `#0B5D3B` marca | `#E7EFE9` marca suave 1 | 6.78 | Sí |
| `#0B5D3B` marca | `#DDEBE2` marca suave 2 | 6.45 | Sí |
| `#0B5D3B` plazas libres | `#DFF2E6` fondo libre | 6.80 | Sí |
| `#FFFFFF` | `#0B5D3B` botón primario | 7.95 | Sí |
| `#FFFFFF` | `#08432A` botón primario (hover) | 11.37 | Sí |
| `#9E1B1B` completo / baja | `#FBE5E5` fondo completo | 6.64 | Sí |
| `#9E1B1B` botón de baja | `#FFFFFF` superficie | 8.00 | Sí |
| `#B42323` | `#FFFFFF` superficie | 6.55 | Sí |

Todas las combinaciones de texto de la paleta cumplen 4.5:1.

### 4.2 Elementos no textuales (referencia WCAG 1.4.11, mínimo 3:1)

Este criterio se aplica a los bordes que identifican un control y a las partes gráficas necesarias para entender la información.

| Elemento | Colores | Ratio | Cumple 3:1 |
| --- | --- | --- | --- |
| Relleno de barra "plazas libres" sobre su pista | `#1E8A4F` / `#E4E9E3` | 3.55 | Sí |
| Relleno de barra "completo" sobre su pista | `#B42323` / `#E4E9E3` | 5.32 | Sí |
| Borde de botón de baja | `#B42323` / `#FFFFFF` | 6.55 | Sí |
| Contorno de foco | `#0B5D3B` / `#FFFFFF` | 7.95 | Sí |
| Contorno de foco | `#0B5D3B` / `#F4F6F2` | 7.31 | Sí |
| Borde de inputs, selects y botones secundarios | `#7D8B81` / `#FFFFFF` | 3.57 | Sí |
| Borde de inputs, selects y botones secundarios | `#7D8B81` / `#F4F6F2` | 3.28 | Sí |
| Borde de tarjeta | `#DDE3DB` / `#FFFFFF` | 1.31 | No (decorativo) |
| Borde de tarjeta | `#DDE3DB` / `#F4F6F2` | 1.20 | No (decorativo) |
| Pista de la barra | `#E4E9E3` / `#FFFFFF` | 1.23 | No (decorativo) |

Notas:

- **Borde de inputs, selects y botones secundarios (corregido)**: el valor original de los mockups, `#C5CFC7`, solo daba 1.60:1 sobre blanco y no cumplía el mínimo de 3:1 que exige WCAG 1.4.11 para los bordes que identifican un control. Se sustituyó por `#7D8B81`, que cumple tanto sobre la superficie como sobre el fondo de página.
- El borde de tarjeta y la pista de la barra son decorativos: la tarjeta se reconoce por su contenido y la ocupación se lee en el texto de la insignia y en el relleno de la barra, que sí cumplen.

## 5. Sistema de diseño implementado (diciembre 2026)

Los componentes de esta guía están implementados como clases globales en `frontend/src/styles/componentes.scss`, siempre sobre los tokens de `tokens.css`. Tailwind sigue disponible para maquetar (rejillas, márgenes), pero sus colores apuntan a los tokens (`bg-marca`, `text-texto-secundario`, `border-borde-control`…; ver `frontend/tailwind.config.js`). No se usan colores sueltos (`#0a5c36`, `text-gray-500`…) en las plantillas.

### 5.1 Tokens añadidos

| Uso | Variable | Valor |
| --- | --- | --- |
| Casi lleno: barra / texto / fondo | `--color-aviso-barra` / `--color-aviso-texto` / `--color-aviso-fondo` | `#B45309` / `#8A3C04` / `#FDF0DC` |
| Información (insignia «Inscrito») | `--color-info-texto` / `--color-info-fondo` | `#1D4E89` / `#E3EEFB` |
| Neutro (finalizado, deshabilitado) | `--color-neutro-texto` / `--color-neutro-fondo` | `#3F4B44` / `#ECEFF0` |
| Acción destructiva | `--color-peligro` / `--color-peligro-hover` | `#B42323` / `#8F1B1B` |
| Sombras | `--sombra-1`, `--sombra-2`, `--sombra-3` | reposo, hover, diálogos |
| Transición corta | `--transicion-rapida` | `160ms ease` |
| Ancho de página | `--ancho-pagina` / `--ancho-pagina-estrecha` | 1200px / 860px |

Todos los pares texto/fondo cumplen contraste AA (comprobado con axe-core en todas las pantallas).

### 5.2 Catálogo de clases

| Componente | Clases |
| --- | --- |
| Página | `.pagina`, `.pagina--estrecha`, `.pagina__cabecera`, `.pagina__titulo`, `.pagina__subtitulo`, `.enlace-volver` |
| Tarjeta genérica | `.tarjeta` |
| Botón | `.btn` + `--primario`, `--secundario`, `--fantasma`, `--peligro`, `--peligro-suave`, `--deshabilitado`; tamaños `--pequeno`, `--grande` |
| Insignia de estado | `.insignia` + `--disciplina`, `--abierto`, `--completo`, `--finalizado`, `--cancelado`, `--inscrito`, `--organizador`; `--pequena` |
| Campo de formulario | `.campo`, `.campo__etiqueta`, `.campo__control` (marca error con `aria-invalid="true"`), `.campo__ayuda`, `.campo__error`, `.campo-fila`, `.campo-fila--tres` |
| Chips | `.chips`, `.chip`, `.chip--activo` (checkbox oculto con `sr-only`) |
| Pestañas | `.pestanas`, `.pestana` (`role="tab"` + `aria-selected`), `.pestana__contador` |
| Aviso en línea | `.aviso` + `--peligro`, `--neutro`, `--info` |
| Estado vacío / error | `.estado-vacio`, `--compacto`, `--error`, `__titulo`, `__texto` |
| Esqueleto de carga | `.esqueleto` + `--chip`, `--titulo`, `--linea`, `--corta`, `--barra`, `--campo`, `--fila`, `--avatar`… |

Componentes Angular compartidos: `<app-toasts>` (avisos, `ToastService`), `<app-confirm-dialog>` (diálogo modal con `<dialog>` nativo) y `<app-event-card>`.

### 5.3 Reglas de interfaz

- **Estados completos**: toda pantalla que carga datos muestra esqueleto mientras carga, estado vacío con una acción, error con «Reintentar» y aviso (toast) al terminar una acción.
- **Formularios**: etiqueta asociada a cada campo, error en línea enlazado con `aria-describedby`, botón deshabilitado y con texto de progreso mientras se envía, y foco en el primer campo con error.
- **Teclado**: enlace «Saltar al contenido», foco visible (`:focus-visible`), menú móvil con `aria-expanded` que se cierra con Escape, pestañas con flechas y diálogos que atrapan el foco.
- **Movimiento**: transiciones de 150 a 200 ms (`--transicion-rapida`, `--transicion-media`): elevación de tarjetas al pasar el ratón, desplazamiento de las flechas en los enlaces, entrada de avisos y diálogos. Todas se desactivan con `prefers-reduced-motion`.
- **Responsive**: diseño desde 360px; sin desplazamiento horizontal; en móvil la navegación va en un menú desplegable y los filtros avanzados se pliegan.

### 5.4 Mapas (Leaflet + OpenStreetMap)

Componentes: `<app-mapa>` (`shared/components/mapa`) y `<app-selector-ubicacion>` (`shared/components/selector-ubicacion`). Estilos globales en `src/styles/mapa.scss` (Leaflet crea sus nodos fuera de los componentes).

| Elemento | Regla |
| --- | --- |
| Contenedor | `.mapa` + `--normal` (300 px, formulario), `--ficha` (280 px) o `--grande` (tablón). `role="region"` con `aria-label` que describe lo que muestra |
| Marcador | Pin SVG propio (`marcadores.ts`): fondo `--deporte-fondo`, borde e icono `--deporte-acento`. Nunca el icono por defecto de Leaflet. Enfocable, con `aria-label` y `title` |
| Grupo | Círculo de marca con el número y texto oculto «N eventos en esta zona» |
| Popup | Nodos DOM con `textContent` (nunca `innerHTML` con texto del usuario); enlace interno con `data-ruta` |
| Controles | Zoom «Acercar» / «Alejar», 40 px, colores de los tokens; la rueda solo hace zoom con el mapa enfocado |
| Atribución | Siempre visible: «© Colaboradores de OpenStreetMap» |
| Alternativa | El mapa nunca es el único acceso: la lista del tablón, la dirección en la ficha y los campos de latitud y longitud en el formulario |

Iconos nuevos: `mapa`, `lista`, `ruta` («Cómo llegar») y `enlace-externo`. Capturas en `docs/capturas/mapa/` (`node scripts/capturas-mapa.mjs`).

## 6. Identidad visual: logotipo, iconos y colores por deporte (diciembre 2026)

### 6.1 Logotipo

![Logotipo de Evently sobre fondo claro](img/marca-claro.png)
![Logotipo de Evently sobre fondo oscuro](img/marca-oscuro.png)

El símbolo es una **«E» trazada con líneas redondeadas cuyo brazo central se separa y se convierte en un balón**: una letra en movimiento, que suelta la pelota para empezar a jugar. Va sobre un cuadro redondeado verde de marca (`--color-marca`, `#0B5D3B`). El texto «Evently» es Manrope ExtraBold (800), la tipografía de la app, convertida a trazados en los SVG para que no dependa de la fuente instalada.

| Fichero | Uso |
| --- | --- |
| `frontend/public/brand/logo.svg` | Símbolo + texto. Se adapta al modo oscuro (`prefers-color-scheme`): el cuadro pasa a `#3DAE74`, el glifo a `#0A2418` y el texto a `#F4F6F2`. |
| `frontend/public/brand/logo-mark.svg` | Solo símbolo (avatares, favicon, espacios pequeños). Funciona desde 16px. |
| `frontend/public/brand/logo-mono.svg` | Una sola tinta (`#14201A`) con el glifo recortado del cuadro: impresión, sellos o fondos de color. |

Dentro de la app se usa el componente `<app-logo [tamano]="34" [conTexto]="true">`, que dibuja el mismo símbolo en línea con los tokens de color. Es decorativo (`aria-hidden`): el enlace o encabezado que lo contiene da el nombre accesible («Evently, ir al tablón de eventos»). Aparece en la cabecera, el pie, el inicio de sesión, el registro, la bienvenida y la página 404.

Contraste: glifo blanco sobre el verde 7.95:1; en modo oscuro, glifo sobre cuadro 5.87:1 y cuadro sobre fondo `#1E1E1E` 5.96:1.

**Usos que hay que evitar**: deformar el símbolo, cambiar su color fuera de estas variantes, separar el balón del resto de la «E» o colocar el logotipo en color sobre fondos verdes.

### 6.2 Favicon y metadatos

| Fichero | Detalle |
| --- | --- |
| `favicon.svg` | Principal. Incluye un `@media (prefers-color-scheme: dark)` interno que aclara el símbolo en pestañas oscuras. |
| `favicon.ico` | 16, 32 y 48 px (entradas PNG). |
| `favicon-16x16.png`, `favicon-32x32.png` | Navegadores sin soporte de SVG. |
| `apple-touch-icon.png` | 180×180, a sangre (iOS redondea las esquinas). |
| `icon-192.png`, `icon-512.png` | Manifest; el 512 también es `maskable` (glifo dentro del área segura). |
| `og-image.png` | 1200×630 para Open Graph y Twitter. |
| `site.webmanifest` | `short_name` «Evently», `theme_color` `#0B5D3B`, `background_color` `#F4F6F2`. |

Todos se generan con `node scripts/generar-marca.mjs` a partir de los SVG (usa Playwright, que ya es dependencia de desarrollo). `index.html` enlaza los iconos, el manifest, `theme-color` y las etiquetas Open Graph; el E2E `e2e/marca.spec.ts` comprueba que todos responden 200.

### 6.3 Set de iconos

![Set de iconos de Evently](img/iconos.png)

Set propio, dibujado para Evently (sin librerías, CDN ni packs de terceros). Reglas de dibujo:

- Rejilla de **24×24**; trazo de **2px** (1.75 a partir de 32px, lo aplica el componente); `stroke-linecap` y `stroke-linejoin` **redondeados**; **sin relleno**.
- Color: `stroke="currentColor"`, así que el icono **hereda el color del texto** que lo rodea.
- Formas simples y reconocibles a 16px; los círculos se escriben como arcos para que todo el set sea una lista de trazados.

Implementación: el registro tipado `frontend/src/app/shared/icons/iconos.ts` (objeto `ICONOS`, tipo `NombreIcono`) y el componente `<app-icon>`:

```html
<!-- Decorativo (por defecto: aria-hidden="true") -->
<button class="btn btn--primario"><app-icon name="anadir" [size]="20" />Publicar evento</button>

<!-- Único contenido del botón: el nombre accesible va en el botón -->
<button class="btn-icono" aria-label="Cerrar aviso"><app-icon name="cerrar" /></button>

<!-- Icono que transmite información por sí solo: role="img" + aria-label -->
<app-icon name="aviso" label="Atención" />
```

| Grupo | Icono | Uso en la app |
| --- | --- | --- |
| Deportes | `futbol`, `futbol-sala`, `padel`, `voley-playa`, `baloncesto` | Tarjeta, ficha, perfil (filas y deportes favoritos) y formulario de publicar |
| Deportes | `tenis`, `running`, `ciclismo`, `natacion` | Reservados para nuevas disciplinas |
| Deportes | `deporte` (trofeo) | Disciplina desconocida o formulario sin deporte elegido |
| Datos | `calendario`, `reloj`, `ubicacion`, `nivel`, `personas` | Fecha, estado finalizado, lugar, nivel y aforo |
| Datos | `organizador` (bandera) | Insignia «Organizas» y línea «Organiza …» |
| Datos | `plaza-libre`, `completo` | Insignias «Abierto» y «Completo», botón «Apuntarme» y plazas libres |
| Datos | `tablon`, `usuario` | Navegación (Tablón, Perfil) |
| Acciones | `buscar`, `filtro`, `chevron-abajo`, `chevron-arriba` | Buscador y botón de filtros del tablón |
| Acciones | `anadir`, `editar`, `cancelar`, `ajustes`, `eliminar`, `compartir` | Publicar, editar, cancelar evento, gestionar y (reservados) eliminar y compartir |
| Acciones | `entrar`, `salir`, `menu`, `cerrar` | Sesión, menú móvil y cierre de avisos |
| Apariencia | `pantalla`, `sol`, `luna` | Selector de tema del perfil (Automático, Claro, Oscuro) |
| Acciones | `flecha-izquierda`, `flecha-derecha` | «Volver» y «Ver detalles» |
| Estados | `check`, `exito`, `error`, `aviso`, `info` | Guardar, toasts, avisos en línea y diálogos de confirmación |

La lámina se regenera desde el propio registro con `node scripts/catalogo-iconos.mjs` (falla si se añade un icono sin incluirlo en un grupo).

### 6.4 Color de cada deporte

Cada deporte tiene siempre **el mismo icono y el mismo color de acento** (`frontend/src/app/shared/icons/deportes.ts`: `iconoDeporte()` y `claseDeporte()`). La clase `deporte--<disciplina>` fija `--deporte-acento` y `--deporte-fondo`, que usan la franja superior de la tarjeta y la ficha, el cuadro `.icono-deporte`, la etiqueta `.eyebrow` y la fecha de las filas del perfil.

| Deporte | Acento | Fondo | Contraste |
| --- | --- | --- | --- |
| Fútbol | `--color-marca` `#0B5D3B` | `#E7EFE9` | 6.78:1 |
| Fútbol sala | `--color-info-texto` `#1D4E89` | `#E3EEFB` | 7.15:1 |
| Pádel | `#5B3A96` | `#EFEAF8` | 7.15:1 |
| Vóley playa | `#0C5F6E` | `#DEF0F2` | 6.20:1 |
| Baloncesto | `--color-aviso-texto` `#8A3C04` | `#FDF0DC` | 6.84:1 |
| Otro | `--color-neutro-texto` `#3F4B44` | `#ECEFF0` | 7.90:1 |

Fútbol, fútbol sala y baloncesto reutilizan tokens que ya existían; pádel y vóley playa añaden dos tonos nuevos (violeta y azul petróleo), oscuros como el resto de la paleta, para que ningún deporte se confunda con los colores de estado (verde libre, rojo completo).

### 6.5 Ilustraciones

`<app-ilustracion nombre="…">` dibuja ilustraciones sencillas con el mismo trazo redondeado y los tokens de color, siempre decorativas (`aria-hidden`):

| Nombre | Dónde |
| --- | --- |
| `sin-eventos` (campo vacío con balón) | Tablón sin eventos; perfil sin eventos organizados |
| `sin-resultados` (lupa sobre lista vacía) | Tablón con filtros sin resultados |
| `sin-inscripciones` (calendario con hueco) | Perfil sin inscripciones |
| `error` (cono de entrenamiento) | Errores de carga en tablón, ficha, formulario y perfil |
| `no-encontrada` (chincheta y camino perdido) | Página 404 y evento inexistente |

### 6.6 Modo oscuro

Activado: ver §7.

## 7. Modo oscuro (diciembre 2026)

Por defecto la web sigue la preferencia del sistema (`prefers-color-scheme: dark`). En **Mi perfil → Apariencia** cada persona puede elegir **Automático**, **Claro** u **Oscuro**:

- La elección se aplica al momento y se guarda en el dispositivo (`localStorage`, clave `evently_tema`), no en la cuenta. `TemaService` (`core/services/tema.ts`) la aplica con el atributo `data-tema` de `<html>`; con «Automático» se quita el atributo y vuelve a mandar el sistema.
- Un script en línea de `index.html` aplica la elección guardada antes de pintar la página, así que no hay parpadeo al recargar.
- La barra del navegador móvil (`theme-color`) sigue también al tema elegido.

Solo se redefinen los tokens: el mixin `tokens-oscuros` de `styles/tema-oscuro.scss` se aplica con `:root[data-tema='oscuro']` y, dentro de `@media (prefers-color-scheme: dark)`, con `:root:not([data-tema='claro'])`. Ningún componente tiene colores propios del modo oscuro. Para que eso funcione, los valores que estaban escritos a mano (fondo translúcido de la cabecera, pie de tarjeta, esqueletos, bordes y fondos de error, sombras, velo del diálogo, anillo de foco, placeholder) pasan a ser tokens nuevos.

También se declara `color-scheme: dark` (los controles nativos —selects, fecha, hora, barras de desplazamiento— se ven oscuros) y `index.html` tiene un `theme-color` para cada esquema (`#0B5D3B` claro, `#0F1512` oscuro).

| Token | Claro | Oscuro |
| --- | --- | --- |
| `--color-fondo-pagina` | `#F4F6F2` | `#0F1512` |
| `--color-superficie` | `#FFFFFF` | `#18201B` |
| `--color-superficie-hundida` | `#FBFCFA` | `#141B17` |
| `--color-borde-tarjeta` / `--color-pista-ocupacion` | `#DDE3DB` / `#E4E9E3` | `#2A352E` |
| `--color-borde-control` | `#7D8B81` | `#6F8076` (3.98:1 sobre superficie) |
| `--color-texto` | `#14201A` | `#E8EEE9` (14.14:1) |
| `--color-texto-secundario` | `#3F4B44` | `#B5C1B8` (8.95:1) |
| `--color-texto-atenuado` | `#4A564F` | `#A3B0A7` (7.39:1) |
| `--color-marca` | `#0B5D3B` | `#4CC285` (7.42:1 sobre superficie) |
| `--color-texto-sobre-marca` | `#FFFFFF` | `#06170D` (8.24:1 sobre la marca) |
| Libre: texto / fondo | `#0B5D3B` / `#DFF2E6` | `#6FD49A` / `#173325` (7.52:1) |
| Completo: texto / fondo | `#9E1B1B` / `#FBE5E5` | `#FF9E9E` / `#3A1A1A` (7.92:1) |
| Aviso: texto / fondo | `#8A3C04` / `#FDF0DC` | `#F5B971` / `#3A2812` (8.08:1) |
| Información: texto / fondo | `#1D4E89` / `#E3EEFB` | `#93C3FF` / `#182A40` (7.96:1) |
| Peligro (botón) / texto encima | `#B42323` / `#FFFFFF` | `#EF6B6B` / `#1F0909` (6.34:1) |
| Pádel: acento / fondo | `#5B3A96` / `#EFEAF8` | `#C9B2F7` / `#2A2140` (8.05:1) |
| Vóley playa: acento / fondo | `#0C5F6E` / `#DEF0F2` | `#79D6E6` / `#12323A` (8.15:1) |

En oscuro la marca pasa a un verde claro con texto oscuro encima, igual que el favicon y el logotipo en su variante oscura, y los botones primarios mantienen el mismo aspecto que el símbolo. El resto de deportes usa los tokens de marca, información y aviso, que ya cambian solos.

Verificación: axe-core da 0 problemas en las 11 vistas, en escritorio y móvil, con el sistema en claro y en oscuro y con el tema forzado en cada sentido; el E2E `e2e/marca.spec.ts` comprueba que el fondo cambia con la preferencia del sistema y con el selector del perfil (también tras recargar). Capturas en `docs/capturas/oscuro/` (`ESQUEMA=dark node scripts/capturas.mjs docs/capturas/oscuro`).

**Para añadir un color nuevo**: defínelo como token en el `:root` de `tokens.css` y en el mixin de `tema-oscuro.scss`, y comprueba el contraste en los dos.

## 8. Chat del evento (diciembre 2026)

`<app-chat-evento>` (`features/events/chat-evento`) va en la ficha, después de los participantes.

- **Bloqueado** (no inscrito, dado de baja o sin sesión): caja con borde discontinuo, icono `candado` en un
  círculo `--color-marca-suave-1` y el texto «Inscríbete para participar en el chat». No se muestra ningún
  mensaje.
- **Lista** (`role="log"`, `aria-live="polite"`, etiqueta «Mensajes del chat», enfocable para desplazarse con
  el teclado): fondo `--color-superficie-hundida`, altura máxima de 420 px con desplazamiento propio.
  - Burbuja ajena: `--color-superficie` con borde de tarjeta, alineada a la izquierda y la esquina inferior
    izquierda menos redondeada.
  - Burbuja propia: `--color-marca-suave-2`, a la derecha, con «Tú» como autor.
  - Cabecera de la burbuja: nombre en negrita, insignia `insignia--organizador` con el icono `organizador`
    para quien organiza, hora (`HH:mm`, o `d MMM, HH:mm` si no es de hoy) y botón de eliminar (`btn-icono`
    con `aria-label` «Eliminar mensaje de …») si se puede borrar.
  - Borrado: «Mensaje eliminado» en cursiva y `--color-texto-secundario`.
  - El texto conserva los saltos de línea (`white-space: pre-wrap`) y corta palabras largas.
- **Estados**: «Cargando mensajes…», vacío «Sé el primero en escribir», error con «Reintentar», aviso
  `aviso--info` de solo lectura (evento cancelado o terminado) y «Reconectando…» (`role="status"`) cuando no
  hay tiempo real.
- **Desplazamiento**: al llegar un mensaje se baja al final solo si el usuario ya estaba abajo; si no,
  aparece el botón «Hay mensajes nuevos». «Cargar mensajes anteriores» antepone la página anterior sin mover
  lo que se estaba leyendo.
- **Formulario**: etiqueta visible «Escribe un mensaje», `textarea` de 2 líneas, ayuda «Enter para enviar ·
  Mayús + Enter para una línea nueva», contador `n/500` (en `--color-peligro` y `aria-invalid` al pasarse) y
  botón primario pequeño «Enviar» con el icono `enviar`, desactivado si está vacío, excede el límite o se
  está enviando («Enviando…»).
- **Borrar** pide confirmación con `<app-confirm-dialog>` peligroso.
- **Iconos nuevos**: `chat`, `candado` y `enviar`, con el trazo de 2 px del set.
