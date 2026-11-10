---
name: CalzArte — GAD Cevallos HUB
description: Sistema visual del marketplace de calzado de talleres de Cevallos, Ecuador.
colors:
  background: '#FAF8F5'
  foreground: '#0F172A'
  card: '#ffffff'
  primary: '#A04018'
  primary-foreground: '#ffffff'
  secondary: '#e8edf1'
  muted: '#edf1f4'
  muted-foreground: '#475569'
  accent: '#f9e7bd'
  destructive: '#b42331'
  border: '#E2DDD5'
  input: '#a2b1bc'
  ring: '#426e86'
  header: '#0F172A'
  header-foreground: '#f5f8fa'
  hero: '#f7e8c8'
  honey: '#f2c46d'
  hover-border: '#859fae'
  dark-background: '#101b25'
  dark-foreground: '#edf3f8'
  dark-card: '#192a38'
  dark-primary: '#f2c46d'
  dark-secondary: '#253b4b'
  dark-muted-foreground: '#bac9d5'
  dark-accent: '#30485a'
  dark-accent-foreground: '#ffffff'
  dark-destructive: '#ff9ba4'
  dark-border: '#3c5263'
  dark-input: '#5a7183'
  search-action: oklch(87.9% 0.169 91.605)
  search-ink: oklch(20.8% 0.042 265.755)
  search-muted: oklch(55.4% 0.046 257.417)
  search-border: oklch(86.9% 0.022 252.894)
  search-ring: oklch(76.9% 0.188 70.08)
  nav-link: oklch(92.4% 0.12 95.746)
typography:
  display:
    fontFamily: Inter, sans-serif
    fontSize: 1.875rem
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.025em
  headline:
    fontFamily: Inter, sans-serif
    fontSize: 1.5rem
    fontWeight: 600
    lineHeight: 1.3333333333333333
  title:
    fontFamily: Inter, sans-serif
    fontSize: 1.25rem
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: Inter, sans-serif
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: Inter, sans-serif
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.4285714285714286
  caption:
    fontFamily: Inter, sans-serif
    fontSize: 0.75rem
    fontWeight: 400
    lineHeight: 1.3333333333333333
rounded:
  sm: 0.5rem
  md: 0.625rem
  lg: 0.75rem
  xl: 1rem
  badge: 2rem
  circle: 50%
spacing:
  '1': 0.25rem
  '2': 0.5rem
  '3': 0.75rem
  '4': 1rem
  '5': 1.25rem
  '6': 1.5rem
  '8': 2rem
  '10': 2.5rem
  '12': 3rem
  '16': 4rem
  '2.5': 0.625rem
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    padding: 0 0.625rem
    height: 2.25rem
  button-outline:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    padding: 0 0.625rem
    height: 2.25rem
  button-secondary:
    backgroundColor: '{colors.secondary}'
    textColor: '{colors.foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    padding: 0 0.625rem
    height: 2.25rem
  button-ghost:
    backgroundColor: transparent
    textColor: '{colors.foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    padding: 0 0.625rem
    height: 2.25rem
  button-destructive:
    backgroundColor: color-mix(in oklab, {colors.destructive} 10%, transparent)
    textColor: '{colors.destructive}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    padding: 0 0.625rem
    height: 2.25rem
  button-link:
    backgroundColor: transparent
    textColor: '{colors.primary}'
    typography: '{typography.label}'
    rounded: '{rounded.md}'
    padding: 0 0.625rem
    height: 2.25rem
  search-input:
    backgroundColor: '{colors.card}'
    textColor: '{colors.search-ink}'
    typography: '{typography.body}'
    rounded: '{rounded.xl}'
    padding: 0.25rem 3.5rem 0.25rem 2.5rem
    height: 3rem
  navigation:
    backgroundColor: '{colors.header}'
    textColor: '{colors.header-foreground}'
    typography: '{typography.label}'
    padding: 0.25rem 1rem
  badge-secondary:
    backgroundColor: '{colors.secondary}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.badge}'
    padding: 0.125rem 0.5rem
    height: 1.25rem
  product-card:
    backgroundColor: '{colors.card}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.lg}'
---

# Design System: Calzado Cevallos

## Dirección vigente — ECOMM-53

El catálogo usa **Swiss Industrial Craft**: cuadrícula técnica de 1 px, fondo alabastro, CTA terracota, títulos Plus Jakarta Sans, texto Inter y datos JetBrains Mono tabulares. La composición es 3/9 en escritorio y filtros en hoja inferior en móvil. Catálogo B2C/B2B, tarjetas de variantes reales, carrito por taller, sin promociones ni sellos inventados. [Contrato y decisiones actuales](../../docs/calzarte-catalog.md).

El contenido posterior registra la dirección anterior ECOMM-48/52; no sustituye esta definición vigente. Sus métricas históricas no son evidencia de la nueva vista.

## Overview

**Creative North Star: "El mercado de Cevallos"**

Un mercado de calzado local con lectura de compra familiar: cabecera azul tinta, búsqueda visible, producto real y acciones reconocibles. La claridad solicitada de MercadoLibre y Amazon se expresa en la jerarquía comercial; la identidad visible conserva el nombre y la procedencia de Cevallos.

Geist sostiene títulos, controles y cifras. Las superficies neutras, los bordes suaves y el acento miel organizan una densidad práctica tanto en móvil como en escritorio. El modo oscuro conserva la jerarquía y mantiene claras las placas fotográficas. Español es el idioma principal; inglés y alemán usan los mismos componentes y estados.

**Key Characteristics:**

- Búsqueda y recorrido de compra reconocibles.
- Azul tinta estructural y miel para orientación y respuesta.
- Fotografías reales con el calzado completo.
- Superficies delimitadas con profundidad ligera.
- Movimiento contenido y sonido voluntario.

## Colors

Azul tinta y neutros fríos sostienen la información; la miel aporta orientación cálida. El frontmatter conserva los valores CSS de origen: hex para los tokens propios y OKLCH para los colores de Tailwind usados en búsqueda y navegación.

### Primary

- **Azul de taller** (`primary`): acciones principales del contenido en modo claro y bloque de invitación a vendedores.
- **Miel de interacción** (`honey`, `dark-primary`): contadores y selección de texto; acción principal y foco en modo oscuro.
- **Amarillo de búsqueda** (`search-action`): botón integrado en el campo de búsqueda. Es el color existente de Tailwind, distinto del token miel.
- **Tinta de cabecera** (`header`) y **blanco de cabecera** (`header-foreground`): navegación persistente en ambos temas; `nav-link` destaca el acceso al catálogo.

### Secondary

- **Lino miel** (`hero`): franja de presentación; conserva texto tinta y placa blanca en los dos temas.
- **Miel suave** (`accent`): respuesta de categorías en claro. En oscuro, el acento semántico usa **azul de apoyo** (`dark-accent`) y texto blanco (`dark-accent-foreground`).

### Neutral

- **Papel frío** (`background`) y **blanco de producto** (`card`): fondo general y paneles claros.
- **Tinta de lectura** (`foreground`) y **gris de ayuda** (`muted-foreground`): texto principal y descripciones secundarias.
- **Grises de superficie** (`secondary`, `muted`): controles secundarios, ayudas y estados inactivos.
- **Líneas frías** (`border`, `input`, `hover-border`): separación de paneles, campos y contorno de tarjeta al pasar el puntero; `ring` marca el foco en claro.
- **Noche de mercado** (`dark-background`), **panel nocturno** (`dark-card`) y **blanco de lectura** (`dark-foreground`): equivalentes de fondo, tarjeta y texto en oscuro. `dark-secondary` sirve también como fondo muted; `dark-muted-foreground`, `dark-border` y `dark-input` mantienen las capas de lectura y controles.
- **Neutros de búsqueda** (`search-ink`, `search-muted`, `search-border`): campo siempre blanco y legible, también en oscuro. `search-ring` es su aro específico.
- **Rojo de error** (`destructive`, `dark-destructive`): mensajes y acciones destructivas. Su función es de estado, no de marca.

`primary-foreground` coincide con el blanco de tarjeta en claro; el texto sobre la acción miel en oscuro usa la tinta de lectura clara. Popovers siguen los colores de tarjeta. Los colores repetidos por roles del CSS no crean una nueva paleta.

### Named Rules

**The Contraste por función Rule.** La cabecera conserva su azul tinta en ambos temas; las superficies y acciones del contenido usan los tokens semánticos del tema activo. La miel señala búsqueda, contadores y orientación; el botón principal del contenido es azul en claro y miel en oscuro.

## Typography

**Display Font:** Geist, con fallback sans-serif.
**Body Font:** Geist, con fallback sans-serif.

Geist se carga con `next/font/google`, subconjunto latino. Geist Mono está disponible en el layout, pero no se eleva a rol visual de compra porque las superficies muestreadas usan Geist Sans. La jerarquía emplea peso y tamaño; no necesita una segunda voz ornamental.

### Hierarchy

- **Display**: título de presentación; parte del token móvil, pasa a (2.25rem) desde `sm` y a (3rem) desde `lg`, manteniendo interlínea estrecha y tracking del token.
- **Headline**: títulos de sección amplios; las secciones alternan entre este rol y Title según su jerarquía. La ficha usa título en (1.875rem), ampliado a (2.25rem) desde `md`, con peso (700).
- **Title**: encabezados de sección y precios de tarjeta. El precio usa cifras tabulares; en ficha sube a (1.875rem).
- **Body**: lectura general; descripciones compactas usan (0.875rem) y las de presentación interlínea relajada (1.625). Los bloques introductorios limitan el ancho con contenedores de lectura, no con una longitud universal de caracteres.
- **Label**: botones, navegación y nombres de producto compactos. Los nombres de tarjeta pasan a Body desde `sm` y admiten hasta dos líneas.
- **Caption**: ayuda, metadatos y enlaces de detalle. Los contadores y las etiquetas del progreso tienen tamaños específicos menores; no son texto de lectura general.

### Named Rules

**The Precio legible Rule.** Presentar las cifras comerciales con números tabulares y una jerarquía clara respecto al nombre y la ayuda; el precio mostrado procede de los datos y la variante disponibles.

## Layout

El contenedor se centra y añade margen interior lateral de (1rem). El ancho máximo sigue el contenedor nativo de Tailwind en cada breakpoint, hasta (96rem); no hay un ancho fijo adicional de marca. La escala de espaciado del frontmatter conserva los pasos de las utilidades: por ejemplo, `4` representa (1rem), no cuatro píxeles. Paneles y tarjetas usan habitualmente (0.75–1.5rem) de separación o padding; secciones usan (2–3rem) y algunos bloques amplios llegan a (4rem).

Los cambios observados usan `sm` (40rem), `md` (48rem), `lg` (64rem), `xl` (80rem) y `2xl` (96rem). En móvil, la búsqueda ocupa una fila propia de la cabecera. Desde `lg` comparte fila con marca y acciones; la franja de procedencia aparece desde `md`. Los accesos secundarios se muestran según espacio disponible y el menú móvil conserva navegación accesible.

Las categorías pasan de dos a cuatro columnas desde `md`. La oferta destacada de uno o dos productos usa una cuadrícula de dos columnas, con tarjeta horizontal desde `md`; el catálogo más amplio puede usar carrusel con dos, tres o cuatro elementos visibles según ancho. Son respuestas a la cantidad disponible, no un número permanente de productos del negocio.

El catálogo coloca filtros plegables sobre los resultados en móvil y una columna de filtros pegajosa desde `lg`. La ficha pasa de una columna a dos desde `lg`; el checkout usa dos tercios para pasos y un tercio para resumen desde ese mismo ancho. El offset pegajoso de filtros e imagen de ficha es (10rem). La página reserva desplazamiento superior de (12rem) para la cabecera persistente.

## Elevation & Depth

La separación se apoya en fondos, bordes y espacios. La cabecera lleva una sombra de separación constante; la tarjeta de producto añade una sombra difusa al pasar el puntero. Los campos, botones outline y tarjetas genéricas heredan la sombra mínima de la biblioteca. Los paneles superpuestos sí usan una sombra mayor y un fondo atenuado con desenfoque cuando el navegador lo permite.

### Shadow Vocabulary

- **Separación de cabecera** (`0 2px 8px #10233118`): bajo la navegación persistente.
- **Respuesta de producto** (`0 5px 18px #142f400c`): tarjeta al pasar el puntero.
- **Mínima de biblioteca** (`0 1px 2px 0 rgb(0 0 0 / 0.05)`): campos, botones outline y tarjetas genéricas.
- **Panel superpuesto** (`0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): sheets laterales.

### Named Rules

**The Contorno antes que sombra Rule.** Delimitar productos y paneles con superficie y borde; reservar la sombra leve para interacción o separación funcional y la sombra elevada para paneles superpuestos.

## Shapes

Las esquinas son suaves: controles canónicos usan el radio `md`, tarjetas de producto y categorías usan `lg`, y paneles de ficha, filtros y checkout usan `xl`. Los valores proceden de la base de radio del CSS (0.75rem) y sus derivados; el token `xl` y la utilidad de panel grande coinciden en (1rem). Contadores y badges son cápsulas; guardar un par usa un botón circular. El borde corriente es de (1px), mientras que las opciones de variante refuerzan su contorno a (2px).

Las fotos se contienen sobre blanco para conservar silueta, punta y suela. Las imágenes cuadradas de tarjeta mantienen padding interior. El destacado solicita al AssetServer un derivado (960 × 640) con recorte por entropía y lo presenta con `contain`: esos parámetros pertenecen a ese componente, no obligan a recortar el resto de fotografías.

## Components

### Buttons

Controles compactos y reconocibles. El botón canónico mide (2.25rem) de alto; la variante grande mide (2.5rem) y la acción de añadir al carrito (3rem). Sus variantes son primary, outline, secondary, ghost, destructive y link. El botón principal usa los colores semánticos; hover reduce el fondo a un (80%) de opacidad. Outline y ghost reciben fondo muted al pasar el puntero; destructive usa rojo atenuado y link se subraya. El foco tiene borde y aro semánticos; la regla global conserva también contorno visible de (2px), separado (3px). El estado presionado baja (1px); deshabilitado reduce la opacidad a (50%) y bloquea la interacción.

### Chips

Badges pequeños con forma de cápsula, borde transparente y variantes de color de la biblioteca. Los indicadores de cabecera usan miel con texto tinta. Las opciones de talla y color de la ficha son etiquetas de radio más grandes: muestran selección con borde primary, aro y fondo tenue; el foco de teclado conserva contorno. Selección y estado requieren su semántica accesible además del color.

### Cards / Containers

La tarjeta de producto combina placa fotográfica blanca, nombre, precio tabular y ayuda; el botón de guardar queda fuera del enlace principal. Borde de (1px), radio `lg`, padding de información de (0.75rem) y (1rem) desde `sm`. El hover cambia contorno y sombra; la imagen puede aumentar ligeramente solo si se permite movimiento. Los paneles de ficha, filtros y checkout delimitan una sola unidad de información, sin envolverla en otra tarjeta redundante. Las tarjetas genéricas de biblioteca conservan su padding y sombra propios; no sustituyen automáticamente la composición de producto.

### Inputs / Fields

Los campos canónicos tienen borde input, fondo transparente, radio `md` y altura de (2.25rem). En móvil usan texto de (1rem), reducido a (0.875rem) desde `md`. Foco con borde ring y aro, errores con texto/borde destructive y mensaje asociado; deshabilitado reduce opacidad. La búsqueda de cabecera es una variante de (3rem), siempre blanca, con icono a la izquierda y botón amarillo a la derecha. Su placeholder y foco usan los colores específicos de búsqueda.

### Navigation

Cabecera azul tinta, pegajosa y por capas horizontales. Marca con icono de huellas, nombre Calzado Cevallos, búsqueda amplia y accesos a favoritos, carrito y cuenta. Catálogo se distingue con amarillo claro y peso reforzado; los enlaces añaden subrayado al pasar el puntero. Las preferencias de idioma, tema y sonido permanecen agrupadas. Menú y favoritos se abren en sheets con cierre visible y manejo de foco de Base UI. El enlace para saltar al contenido aparece al recibir foco.

### Respuesta de compra

Guardar usa corazón con relleno y `aria-pressed`, contador sincronizado y un pulso de escala (1 → 1.25 → 1) durante (0.25s). Añadir al carrito cambia el texto y el icono tras éxito y muestra confirmación. El sonido breve requiere activación voluntaria previa; nunca reemplaza la confirmación visual. Motion usa la preferencia del usuario y el CSS reduce animaciones y transiciones a (.01ms) cuando se solicita movimiento reducido. Las transiciones ordinarias de producto/categoría duran (.18s); la imagen de tarjeta usa (.5s), el progreso de checkout (.3s) y los sheets (.2s).

## Do's and Don'ts

### Do:

- **Do** mantener la búsqueda visible y los controles principales accesibles en móvil y escritorio.
- **Do** reutilizar los colores semánticos y comprobar los dos temas, incluido el foco visible.
- **Do** mostrar el calzado completo sobre una placa clara, con nombre y precio próximos a la imagen.
- **Do** adaptar la distribución a la cantidad real de productos y ocultar controles de carrusel que no pueden desplazarse.
- **Do** conservar etiquetas, errores y estados traducidos en español, inglés y alemán.
- **Do** respetar movimiento reducido y activar el sonido únicamente mediante la preferencia voluntaria.

### Don't:

- **Don't** inventar descuentos, opiniones, garantías ni promesas comerciales para completar una composición.
- **Don't** sustituir las fotos reales por imágenes que alteren el producto ofrecido.
- **Don't** duplicar tarjetas contenedoras alrededor de una ficha o grupo de filtros que ya tiene su propio panel.
- **Don't** recortar el zapato para llenar el encuadre ni mantener flechas de carrusel inactivas como decoración.
- **Don't** usar el color como única señal de selección, error o avance.

La evidencia visual y los límites de comprobación de esta entrega quedan en `.impeccable/review/qa-notes.md`; los resultados de revisión no convierten condiciones comerciales ni datos del catálogo de ejemplo en reglas visuales. Las capturas locales son material de revisión ignorado y no son assets publicados.

## Logos oficiales de CalzArte

La cabecera utiliza la variante horizontal (caja compacta por debajo de 360 px) y el pie la marca tipográfica originales, sobre superficies blancas en ambos temas. La caja completa genera favicon SVG/ICO y pantalla de inicio PNG, centrada con margen. No aplicar filtros, recortes o recoloreado a los SVG. Se conservan los colores del resto de la interfaz y las marcas de talleres. Procedencia, dimensiones y usos en [la guía de marca](../../docs/calzarte-brand.md).
