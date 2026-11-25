## Why
ECOMM-126: https://linear.app/joel-penaloza/issue/ECOMM-126

Auditoría externa, hallazgos S3 y S4: `npm audit` daba 6 críticas, 26 altas y 59 moderadas.

- **next 16.3.6:** dentro del aviso crítico 16.0.0–16.4.4, que afecta a la caché autoalojada y a `use cache`.
- **body-parser 2.3.0 y 1.20.8, multer 2.4.0:** denegación de servicio en la API.
- **handlebars 4.7.9:** avisos críticos.
- **sharp 0.34.5:** fallos en libvips.

## What Changes
- **next:** `^16.4.6` en la tienda, y `overrides` a 16.4.6 para que el dashboard de Vendure y `next-intl` no traigan una segunda copia.
- **handlebars:** 4.7.10, también para `@vendure/email-plugin` (`overrides`).
- **multer:** 2.5.0 (`overrides`; `@nestjs/platform-express` la fija en 2.4.0).
- **sharp:** 0.35.5 en todo el árbol (`overrides`; `@vendure/asset-server-plugin` traía 0.34.5).
- **body-parser:** 2.4.0 y 1.20.9, dentro de los rangos de Express 5 y 4.
- **Lockfile:** regenerado dentro de los rangos declarados. Editarlo a mano dejaba fuera paquetes con `overrides`.

No cambia comportamiento: no hay deltas de especificación (`skip_specs: true`).

## Impact
- **Después:** `npm audit` queda en 0 críticas, 16 altas y 48 moderadas.
- **Altas restantes:**
  - salen de dependencias internas de Vendure 3.7.3 (Apollo Server 4, graphql-tools, Nest GraphQL, design tokens), de vite 7 del dashboard, de lodash, ws y zod transitivos, y de nodemailer, que no tiene parche;
  - fabric 5.3.0, cuyo aviso es XSS al exportar SVG con fabric, algo que el código no hace. Pasar a fabric 7 es una migración del diseñador de etiquetas y queda como tarea aparte.
