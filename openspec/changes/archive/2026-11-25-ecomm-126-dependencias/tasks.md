## Implementation
- [x] 1.1 next, handlebars, multer, sharp y body-parser con parche; lockfile regenerado.
- [x] 1.2 Compilaciones completas y pruebas.

## Evidence
- **`npm audit`:** pasó de 6 críticas, 26 altas y 59 moderadas a 0 críticas, 16 altas y 48 moderadas.
- **Versiones instaladas:** `npm ls` muestra next 16.4.6 (una sola versión), handlebars 4.7.10, multer 2.5.0, sharp 0.35.5 y body-parser 2.4.0 y 1.20.9. Ningún paquete inválido ni faltante.
- **Compilación del servidor:** `npm run build -w server` correcta (arquitectura, dashboard y servidor).
- **Compilación de la tienda:** `next build` correcta con Next 16.4.6 contra la API local (rutas con prerender parcial y `/api/revalidate`), y ESLint sin errores.
- **Pruebas:**
  - servidor: 281 en verde con `APP_ENV=dev`; queda una falla de entorno (Redis). `transactional-emails` ahora compara la versión de handlebars con la que resuelve `@vendure/email-plugin`;
  - tienda: 151 en verde.
