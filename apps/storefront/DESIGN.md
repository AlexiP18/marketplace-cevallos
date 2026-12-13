---
name: CalzArte - GAD Cevallos HUB
description: Sistema visual del marketplace de calzado de talleres de Cevallos, Ecuador (Swiss Industrial Craft).
colors:
  background: '#FAF8F5'
  foreground: '#0F172A'
  card: '#ffffff'
  primary: '#A04018'
  primary-foreground: '#ffffff'
  secondary: '#EFECE6'
  muted: '#EFECE6'
  muted-foreground: '#475569'
  accent: '#F3E4D8'
  accent-foreground: '#843210'
  destructive: '#b42331'
  success: '#166534'
  warning: '#92400E'
  info: '#1D4ED8'
  whatsapp: '#0E6F3A'
  whatsapp-hover: '#0A562C'
  border: '#E2DDD5'
  input: '#C3BAB0'
  ring: '#A04018'
  header: '#0F172A'
  header-foreground: '#FAF8F5'
  hero: '#f7e8c8'
  honey: '#f2c46d'
  hover-border: '#859fae'
  dark-background: '#181C23'
  dark-foreground: '#F4EFE7'
  dark-card: '#222833'
  dark-primary: '#E49A70'
  dark-primary-foreground: '#181C23'
  dark-secondary: '#2E3440'
  dark-muted-foreground: '#C5C0B9'
  dark-accent: '#48362D'
  dark-accent-foreground: '#F3C6A8'
  dark-destructive: '#ff9ba4'
  dark-success: '#86EFAC'
  dark-warning: '#FDE68A'
  dark-info: '#93C5FD'
  dark-border: '#48505D'
  dark-input: '#646C78'
  dark-hero: '#1c2836'
  dark-hero-foreground: '#f2f5f7'
  search-action: oklch(87.9% 0.169 91.605)
  search-ink: oklch(20.8% 0.042 265.755)
  search-muted: oklch(55.4% 0.046 257.417)
  search-border: oklch(86.9% 0.022 252.894)
  search-ring: oklch(76.9% 0.188 70.08)
  nav-link: oklch(92.4% 0.12 95.746)
typography:
  display:
    fontFamily: 'Plus Jakarta Sans, Inter Variable, sans-serif'
    fontSize: 1.875rem
    fontWeight: 800
    lineHeight: 1.07
    letterSpacing: -0.035em
  headline:
    fontFamily: 'Plus Jakarta Sans, Inter Variable, sans-serif'
    fontSize: 1.5rem
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: 'Inter Variable, sans-serif'
    fontSize: 1.25rem
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: 'Inter Variable, sans-serif'
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: 'Inter Variable, sans-serif'
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.4285714285714286
  mono:
    fontFamily: 'JetBrains Mono Variable, monospace'
    fontSize: 0.75rem
    fontWeight: 600
    fontVariantNumeric: tabular-nums
rounded:
  base: 0.25rem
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
  button-whatsapp:
    backgroundColor: '{colors.whatsapp}'
    hoverBackgroundColor: '{colors.whatsapp-hover}'
    textColor: '{colors.primary-foreground}'
    typography: '{typography.label}'
    rounded: '{rounded.lg}'
    height: 2.5rem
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
  product-card:
    backgroundColor: '{colors.card}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.lg}'
---

# Design System: CalzArte (GAD Cevallos HUB)

## Direccion vigente: Swiss Industrial Craft

El storefront utiliza la direccion **Swiss Industrial Craft** definida en `apps/storefront/src/app/[locale]/globals.css` y documentada junto a [los contratos del catalogo](../../docs/calzarte-catalog.md) y [la gobernanza frontend](../../docs/frontend-tooling-governance.md): cuadrícula tecnica de 1 px, fondo alabastro (`#FAF8F5`), tinta oscura (`#0F172A`), acento principal terracota (`#A04018` en claro, `#E49A70` en oscuro), titulos en **Plus Jakarta Sans**, lectura general en **Inter** y cifras o etiquetas tecnicas tabulares en **JetBrains Mono**. La composicion del catalogo es 3/9 en escritorio con barra de filtros pegajosa y hoja desplegable en movil.

## Identidad y proposito comercial

**Estrella norte: "El mercado de Cevallos"**

CalzArte conecta directamente a talleres de calzado locales de Cevallos (Tungurahua, Ecuador) con compradores al detalle (B2C) y mayoristas (B2B). La jerarquia privilegia la busqueda inmediata, la identificacion del taller productor, las tallas y variantes reales en inventario, el carrito agrupado por taller y las reservas con plazo visible, sin promociones ficticias ni reseñas o insignias inventadas. Español es el idioma base; ingles y aleman comparten exactamente los mismos tokens, componentes y estados.

## Paleta y contraste por rol

* **Cabecera estructural**: azul tinta oscuro (`#0F172A`) sobre texto alabastro (`#FAF8F5`) en ambos temas, con pildoras interactivas ambar (`#f2c46d`) al enfocar o pasar el puntero.
* **Accion primaria**: terracota (`#A04018` con texto `#ffffff`) en modo claro; cobre calido (`#E49A70` con tinta `#181C23`) en modo oscuro.
* **Hero de portada**: lino calido (`#f7e8c8`) en modo claro y pizarra oscura (`#1c2836` con texto `#f2f5f7`) en modo oscuro, preservando contraste WCAG AA.
* **Canal directo WhatsApp**: verde de alto contraste (`#0E6F3A`, hover `#0A562C`, contraste medido `6.26:1` con texto blanco) para consultas de producto, cotizaciones B2B y coordinacion de pagos.
* **Superficies y bordes**: papel alabastro (`#FAF8F5`) y tarjetas blancas (`#ffffff`) delimitadas por bordes finos (`#E2DDD5`) en claro; pizarra profunda (`#181C23` / `#222833`) con bordes `#48505D` en oscuro.
* **Estados semanticos**: rojo destructivo (`#b42331` en claro, `#ff9ba4` en oscuro) reservado a errores y confirmaciones destructivas; nunca usar bordes de color en un solo lado ni comunicar estado unicamente con color. Exito (`#166534` / `#86EFAC`), advertencia (`#92400E` / `#FDE68A`) e informacion (`#1D4ED8` / `#93C5FD`) tienen token propio (`--success`, `--warning`, `--info`) para texto e iconos, siempre junto a una palabra.
* **Pie**: azul noche (`#0F172A`) en ambos temas, con acento cobre (`#E49A70`). La pila de fotos usa papel blanco y pizarra (`#1e293b`), que no cambian con el tema.

## Tipografia 100% autoalojada

Ninguna tipografia depende de descargas remotas en tiempo de compilacion (`next/font/google` esta prohibido):

* **Display (`--font-jakarta`)**: **Plus Jakarta Sans** (pesos `700` y `800`) cargada mediante `next/font/local` desde `src/site/fonts/plus-jakarta-sans-{700,800}-latin.woff2`.
* **Cuerpo (`--font-inter`)**: **Inter Variable** cargada con `@fontsource-variable/inter` desde `src/site/locale-layout.tsx`.
* **Monoespaciada (`--font-jetbrains-mono`)**: **JetBrains Mono Variable** cargada con `@fontsource-variable/jetbrains-mono` para precios tabulares (`tabular-nums`), SKUs, contadores de reserva y etiquetas tecnicas.
* **Manuscrita (`--font-hand`)**: **Gochi Hand** (SIL OFL 1.1) desde `src/site/fonts/gochi-hand-400-latin.woff2`, solo en la nota y los pies de foto de la pila del pie.

## Primitivos UI, composicion y movimiento

* **Componentes Base UI (`@base-ui/react`)**: el sistema usa `shadcn/ui` (`base-vega`) sobre `@base-ui/react`. La composicion de botones y enlaces emplea `render={...}` (nunca `asChild` exclusivo de Radix) y evita `<select>` nativos en el storefront.
* **Geometria y tarjetas**: base `--radius: 0.25rem` (4px) con tarjetas de producto redondeadas, foto completa de calzado con `object-contain` sobre fondo blanco limpio, nombre visible sin `aria-label` duplicado que rompa `label-content-name-mismatch`, precio tabular y boton de guardado o consulta fuera del `<Link>` principal.
* **Layout responsivo**: diseño mobile-first (`min-width`), objetivos tactiles minimos de `44px` en catalogo y botones principales de tienda, opciones de talla/color en PDP con `min-w-0` y ajuste de texto (`break-words`) para no desbordar ni siquiera a zoom de texto `1.25x` en `375px`.
* **Movimiento y audio**: microtransiciones CSS breves (`150ms` a `250ms`) y animaciones complejas unicamente con `motion/react` v14 bajo `<LazyMotion features={domAnimation}>`, respetando `useReducedMotion()` y `@media (prefers-reduced-motion: reduce)`. Sonido de compra estrictamente opt-in y complementario al feedback visual.

## Reglas editoriales (Do / Don't)

### Hacer (Do)
* Mantener la busqueda de cabecera visible y accesible en escritorio y movil.
* Garantizar los 8 estados interactivos (default, hover, focus, active, disabled, loading, error, selected) y foco visible de `2px` en claro y oscuro.
* Conservar etiquetas, ayudas y mensajes traducidos en español (`es`), ingles (`en`) y aleman (`de`).
* Confirmar cero desbordamiento horizontal y cero violaciones `axe-core` WCAG 2.2 A/AA antes de aprobar cambios de interfaz.

### Evitar (Don't)
* No usar emojis ni guiones tipograficos largos o medios (em dash o en dash) en texto de interfaz, documentacion o mensajes.
* No inventar descuentos, reseñas, metricas falsas ni insignias promocionales.
* No recortar el calzado en miniaturas de catálogo ni envolver paneles ya delimitados con tarjetas redundantes.
* No usar `next/font/google`, motores 3D/WebGL ni un segundo motor de animacion distinto a `motion/react`.

## Logos oficiales de CalzArte

La cabecera utiliza la variante horizontal (compacta por debajo de 360px) y el pie la marca tipografica original sobre placas blancas limpias en ambos temas, sin aplicar filtros ni recoloreado a los SVG. Procedencia y medidas en [la guia de marca](../../docs/calzarte-brand.md).
