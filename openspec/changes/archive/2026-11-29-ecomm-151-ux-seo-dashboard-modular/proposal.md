## Why
ECOMM-151: https://linear.app/joel-penaloza/issue/ECOMM-151/frontend-uxui-seo-social-y-modularizacion-del-dashboard-p0-y-etapas-0

- La auditoria frontend del storefront y del dashboard detecto defectos P0 de accesibilidad (contraste en claro/oscuro, foco visible, etiquetas y tamanos tactiles), huecos de paridad i18n (`es`, `en`, `de`) y confirmaciones nativas `window.confirm()` en acciones destructivas del administrador.
- El storefront carecia de generacion dinamica de `robots.txt`, `sitemap.xml`, tarjetas OpenGraph por modelo y taller, una ruta 404 localizada y lineamientos unificados B2C/B2B y de fotografias de talleres.
- Cuatro vistas densas del dashboard (`warehouse`, `statistics`, `footwear-catalog` y `labeling`) concentraban consultas, estado, calculos y UI en archivos monoliticos dificiles de mantener dentro de RNF-08, y `apps/server` consumia `recharts` mediante hoisting implicito desde `@vendure/dashboard`.

## What Changes
- **Higiene de repositorio y gobernanza (Etapas 0 y 1):**
  - Se anaden exclusiones ancladas en `.gitignore` para no versionar notas de sesion sensibles (`HANDOVER.md`, exportaciones `.txt`) ni herramientas locales externas del kit de diseno (`GEMINI.md`, `.claude/`, `scripts/`, `tokens/`, etc.).
  - Se documenta [docs/frontend-tooling-governance.md](../../../docs/frontend-tooling-governance.md) y se depuran componentes UI no utilizados y dependencias innecesarias (`recharts` retirado de `apps/storefront`), alineando tokens de `DESIGN.md` y `globals.css`.
- **Correcciones P0 en Storefront y Admin Dashboard:**
  - Ajustes de contraste WCAG 2.2 AA en claro y oscuro, foco visible por teclado, etiquetas accesibles, objetivos tactiles minimos de 44 px y paridad de mensajes en `es`, `en` y `de`.
  - Reemplazo de `window.confirm()` en acciones destructivas del dashboard por `ConfirmDialog` accesible (`apps/server/src/plugins/shared/dashboard/confirm-dialog.tsx`).
- **SEO social, fluidez UX y guia de medios (Etapa 2):**
  - Generacion dinamica de `/robots.txt`, `/sitemap.xml` y tarjetas OpenGraph (`src/app/[locale]/opengraph-image.tsx`, `product/[slug]/opengraph-image.tsx` y `workshops/[slug]/opengraph-image.tsx` apoyadas en `src/site/seo/` y `src/site/og/`).
  - Ruta catch-all localizada para devolver HTTP 404 (`src/app/[locale]/[...rest]/page.tsx` y `src/site/not-found.tsx`).
  - Unificacion visual B2C/B2B, alineacion de selector y CSS, microinteracciones con `motion/react` v14 (`prefers-reduced-motion`) con audio sintetico curado (`synthetic.ts`), y guia operativa [docs/guia-fotos-talleres.md](../../../docs/guia-fotos-talleres.md).
- **Modularizacion RNF-08 del Dashboard y observabilidad UX (Etapa 3):**
  - Descomposicion de `warehouse-page.tsx`, `statistics-page.tsx`, `product-variant-matrix.tsx` y `labeling-page.tsx` en modelos, consultas y componentes de dominio dentro de sus plugins.
  - Declaracion explicita de `recharts` (`^2.15.4`) en `apps/server/package.json` y actualizacion de [docs/architecture.md](../../../docs/architecture.md).
  - Plan de observabilidad UX self-hosted con OpenReplay en [docs/observabilidad-ux-openreplay.md](../../../docs/observabilidad-ux-openreplay.md), separado de Oracle Cloud (`157.151.232.8`) y con enmascaramiento LOPDP.

## Impact
- **Storefront:** nuevas rutas de metadatos SEO (`/robots.txt`, `/sitemap.xml`, `opengraph-image`) y catch-all 404 bajo `/[locale]/...`; reduccion de componentes shadcn no usados.
- **Dashboard y servidor:** sin cambios de esquema de base de datos ni de contratos GraphQL publicos; dependencia directa `recharts` explicitada en `apps/server`.
- **Documentacion:** tres guias nuevas (`frontend-tooling-governance.md`, `guia-fotos-talleres.md`, `observabilidad-ux-openreplay.md`) y registro RNF-08 actualizado en `docs/architecture.md`.
