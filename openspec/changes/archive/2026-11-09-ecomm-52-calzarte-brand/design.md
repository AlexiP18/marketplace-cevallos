## Context

Los SVG proporcionados contienen únicamente trazados, grupos y recortes locales; no tienen scripts ni recursos externos. El símbolo de caja es vertical (942×1087), por lo que convertirlo directamente recortando a cuadrado deformaría o perdería partes.

## Goals / Non-Goals

Usar las cuatro variantes donde su composición encaja y mantener la identificación accesible. No rediseñar las imágenes oficiales, las marcas de vendedores o el resto de la paleta del proyecto.

## Decisions

La tienda sirve horizontal, marca tipográfica y caja desde public/brand; el dashboard sirve vertical, marca tipográfica y caja desde dashboard-public/brand, mediante publicDir de Vite. Las copias compartidas mantienen los mismos bytes originales. Se documenta la procedencia y asignación.

La caja se centra dentro de un icono SVG cuadrado con margen y fondo blanco, del que se generan ICO de 16/32/48 y PNG de 180 para pantalla de inicio. Los metadatos de Next y la entrada del dashboard apuntan a sus propios iconos. Se retira el favicon de plantilla por idioma que tendría precedencia sobre los metadatos.

Los logos mantienen colores originales sobre fondo claro incluso en modo oscuro. Las imágenes tienen dimensiones intrínsecas, tamaño adaptable y nombres accesibles. Se verifica móvil, escritorio, claro/oscuro e iconos servidos, además del build y las comprobaciones del proyecto.

## Risks / Trade-offs

Los favicon pueden quedar en caché del navegador. El publicDir del dashboard reemplaza el favicon de plantilla; se comprueba la entrada HTML y el artefacto de producción para evitar perder su ruta base. La marca se aplica a la plataforma, sin sustituir las identidades de negocios.
