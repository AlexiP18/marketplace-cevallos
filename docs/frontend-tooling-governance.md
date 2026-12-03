# Gobernanza de herramientas y skills frontend (`CalzArte - GAD Cevallos HUB`)

Esta guía ordena la convivencia entre los archivos rectores del repositorio y los skills frontend instalados en `.agents/skills/`, evitando reglas duplicadas, incompatibilidades entre librerías UI y regresiones visuales o de accesibilidad.

## 1. Precedencia y matriz de uso de skills

En cualquier tarea de interfaz, diseño o copy en `apps/storefront` y en los paneles de `apps/server/src/plugins/*/dashboard`, el orden de autoridad es el siguiente:

1. **Reglas del proyecto y arquitectura**: [`AGENTS.md`](../AGENTS.md) (incluyendo arquitectura modular RNF-08 y flujo OpenSpec/Linear), [`GEMINI.md`](../GEMINI.md) y [`apps/storefront/PRODUCT.md`](../apps/storefront/PRODUCT.md).
2. **Sistema visual vigente**: [`apps/storefront/DESIGN.md`](../apps/storefront/DESIGN.md) (dirección **Swiss Industrial Craft**) y [`apps/storefront/src/app/[locale]/globals.css`](../apps/storefront/src/app/[locale]/globals.css). En el Dashboard administrativo, rigen los tokens de [`apps/server/vite.config.mts`](../apps/server/vite.config.mts) y [`apps/server/src/plugins/multivendor/dashboard/administration.css`](../apps/server/src/plugins/multivendor/dashboard/administration.css).

| Momento del trabajo | Skills / herramientas responsables | Criterio de aplicación |
| :--- | :--- | :--- |
| **Definición visual y crítica de diseño** | `design-doctrine`, `design-review`, `a11y-audit`, carpeta `apps/storefront/.impeccable` | Contrastar jerarquía comercial, 8 estados interactivos y coherencia con `DESIGN.md` antes de escribir código. |
| **Prevención de deriva y copy genérico** | `antislop-ui`, `antislop-copywriting`, `antislop-layoutmobile` + reglas de `GEMINI.md` | Complementan a `GEMINI.md` y usan `DESIGN.md` como ancla de dirección; prohíben relleno comercial, estadísticas inventadas y degradación en móvil. |
| **Animaciones y transiciones** | `motion-animate` (especialmente `base-ui.md`, `react.md`, `css-or-motion.md`) y `motion-css-spring` | Elegir CSS para microtransiciones simples y `motion/react` v14 para presencia, layout y gestos complejos. Nota: `motion-css-spring` sirve como referencia de curvas `linear()` cuando no esté conectado el servidor MCP de Motion. |
| **Tableros y vistas densas del Dashboard** | `data-dashboard` + modularidad RNF-08 | Respetar `@vendure/dashboard`, estados `busy`, toasts `useActionToast` y `ConfirmDialog` accesible antes de acciones destructivas. |
| **Verificación previa a publicación (QA)** | `design-qa`, scripts locales (`scripts/validate_contrast.py`, `scripts/check_no_emoji.py`), Playwright + `axe-core` y `Esponsively` | Validar WCAG 2.2 A/AA en claro y oscuro, cero desborde horizontal (`320px`/`375px` a 1x y `1.25x`, `768px`, `1280px`) y foco visible por teclado. |

## 2. Reglas obligatorias del stack tecnológico

* **Primitivos Base UI (`@base-ui/react`), nunca APIs exclusivas de Radix**:
  * El Storefront usa shadcn/ui configurado sobre `@base-ui/react`. La composición de enlaces y disparadores debe usar la propiedad `render={...}` (y nunca `asChild` de Radix UI).
  * Al tomar inspiración o snippets externos (`devl`, `Shadcn Examples`), utilizar únicamente sus variantes para **React + Base UI** o adaptar explícitamente los triggers a `render={...}`.
* **Movimiento sobrio con `motion/react` v14**:
  * Usar únicamente `motion/react` (bajo `<LazyMotion features={domAnimation}>`) y respetar siempre `useReducedMotion()` además de `@media (prefers-reduced-motion: reduce)`.
  * No importar APIs heredadas de `framer-motion`.
* **Tipografía 100% autoalojada (`Fontsource` + `next/font/local`)**:
  * Prohibido importar `next/font/google` en `apps/storefront`. Los servidores de compilación e integración continua no deben depender de descargas externas de Google Fonts (riesgo ya detectado en ECOMM-119).
  * `Plus Jakarta Sans` se carga con `next/font/local` desde `apps/storefront/src/site/fonts/`; `Inter` (`@fontsource-variable/inter`) y `JetBrains Mono` (`@fontsource-variable/jetbrains-mono`) se cargan desde paquetes npm locales.
* **Higiene estricta de UI y texto (`GEMINI.md`)**:
  * Cero emojis en interfaz, código, comentarios, JSON o documentación.
  * Cero guiones tipográficos largos o medios (em dash y en dash) en copy de UI y documentación nueva; usar coma, dos puntos o paréntesis.
  * Prohibido usar `<select>` nativo en el Storefront cuando exista el componente del sistema; prohibido resaltar tarjetas o alertas con un borde de color en un solo lado.
* **Exclusiones explícitas de librerías**:
  * No instalar motores 3D, WebGL o partículas (`Three.js`, `Spline`, `Paper Shaders`, `tsParticles`).
  * No añadir un segundo motor de animación (`GSAP`, `Anime.js`) teniendo `motion` v14.
  * No añadir dependencias acopladas exclusivamente a Radix UI (`Joly UI`, etc.).

## 3. Hoja de ruta posterior a Etapa 1 (OpenSpec + Linear)

Cada iniciativa funcional siguiente debe tramitarse en OpenSpec (`openspec/changes/ecomm-<id>-<descripcion>/`) antes de editar código:

* **Etapa 2 (Conversión, compartición social y fluidez UX)**:
  * **SEO social y descubrimiento**: generar `opengraph-image.tsx` dinámico con `Satori` (`ImageResponse` de Next.js) usando criterios de `OGPedia` para portada, fichas de producto (`/product/[slug]`) y talleres (`/workshops/[slug]`), junto con `sitemap.ts` y `robots.ts`, validando antes de publicar con `IsReadyForLaunch`.
  * **Unificación B2C/B2B y simplificación de flujos**: alinear el catálogo mayorista (`/?modo=b2b`) y el storefront B2C guiados por `DesignforB2B`, simplificar pasos de checkout/comprobantes (`checkout-flow.tsx`, `manual-payment-panel.tsx`), registro de talleres (`seller-registration-form.tsx`) y selector/guía de tallas (`product-info.tsx`, `foot-measure-dialog.tsx`) con referencias de `Mobbin`, `Refero`, `abtest.design`, `devl` y `Shadcn Examples` (Base UI); renovar `not-found.tsx` con inspiración de `404s.design`.
  * **Microinteracciones y audio curado**: incorporar iconos SVG animados tipo copy-paste de `Lucide Animated` (cero dependencias adicionales) en favoritos, carrito, copia de cuentas y filtros; aplicar transiciones sobrias (`Transitions.dev`) y reemplazar los osciladores puros de `apps/storefront/src/features/shopping/audio/synthetic.ts` por micro-sonidos curados (`uisfx` / `soundcn`) conservando el opt-in actual.
  * **Guía operativa de medios para talleres**: documentar el flujo local con `BackgroundRemover` y `Squoosh` para uniformar fondos blancos y compresión WebP/AVIF previa a la carga al catálogo.
* **Etapa 3 (Modularización del Dashboard y observabilidad UX)**:
  * **Descomposición de vistas densas**: dividir los archivos extensos del Dashboard (`labeling-page.tsx`, `statistics-page.tsx`, `product-variant-matrix.tsx`, `warehouse-page.tsx`) en componentes de dominio reutilizables siguiendo patrones de `BoardUI`, `data-dashboard` y las fronteras modulares de RNF-08 (`npm run test:architecture`).
  * **Observabilidad en producción**: planificar el despliegue self-hosted de `OpenReplay` en infraestructura dedicada (sin sobrecargar la instancia actual de Oracle Cloud) con enmascaramiento estricto de datos sensibles para analizar abandono en reserva con TTL y subida de comprobantes.
