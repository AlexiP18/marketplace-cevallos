---
type: patch
areas:
  - site
---

## Intent

Integrar los SVG oficiales de CalzArte en cabecera y pie y usar el símbolo de caja como favicon y pantalla de inicio.

## Invariants

Conservar colores, proporciones, nombres accesibles y legibilidad en ambos temas; no reemplazar las marcas particulares de vendedores. La navegación y los controles de compra se mantienen.

## Integration guidance

Mantener public/brand, favicon.svg, favicon.ico y apple-touch-icon.png junto con los metadatos de site/locale-layout.tsx. No restaurar el favicon de plantilla de src/app/[locale], que tendría precedencia. Los tamaños de marca deben conservar espacio para menú, carrito y cuenta en móvil: por debajo de 360 px se usa la caja compacta y después la versión horizontal. Procedencia y asignación en docs/calzarte-brand.md, en la raíz del repositorio.

## Verification

Ejecutar upgrade:validate, pruebas, lint, tipos y build. Comprobar cabecera y pie en claro/oscuro y móvil/escritorio, enlaces al inicio y los tres formatos de iconos, conservando es/en/de.
