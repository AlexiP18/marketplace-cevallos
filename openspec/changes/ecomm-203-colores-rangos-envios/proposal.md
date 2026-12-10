## Why
Revisión del 2026-12-09 (ECOMM-203):
- «Crear variantes» fallaba con un color de la paleta del taller («Aqua Marina»): el campo de color de la variante solo admitía 12 colores fijos.
- Perspectivas se veía vacía: una regla CSS de ECOMM-187 ocultaba la tarjeta «Métricas» mientras su contenido estaba vacío, y el gráfico necesita la tarjeta visible para dibujarse.
- El lienzo de Etiquetas parpadeaba al 120–130 % de zoom con las dos columnas abiertas.
- Envíos del superadministrador: servicio y teléfonos de las operadoras como texto libre, tarifas sin contadores, calculadora con cualquier provincia de origen y con productos, pestaña de entrega propia que no le corresponde y listas sin búsqueda.
- Catálogo: faltaba copiar el tono de un color, indicar los rangos de talla de cada combinación y filtrar la tabla de variantes.

## What Changes
- Color de la variante: cualquier nombre de hasta 60 caracteres (hasta 3 colores), sin la lista fija.
- Combinaciones de color: botón para copiar el tono y rangos de talla por combinación (sin marcar: todos los del producto).
- Gestionar variantes: elección por rango de talla, celdas que no aplican marcadas «—», filtros (rango, color, capellada, suela, sin existencias) y columna fija elegible.
- Envíos (superadministrador): servicio obligatorio en lista con «Otro», teléfono fijo, celular y WhatsApp con máscara (fijo o celular obligatorio en courier), tarifas con contadores numéricos y entrega en lista con «Otro», calculadora por peso con origen en Tungurahua, sin pestaña de entrega propia, búsqueda por nombre.
- Migración `1791780800000-shipping-carrier-contacts`: columnas `mobilePhone` y `whatsapp`; un teléfono guardado que ya es celular pasa a «celular».
- Perspectivas: la regla CSS no se aplica a sus bloques.
- Etiquetas: el lienzo se mide sin depender de las barras de desplazamiento.

## Capabilities
### Modified Capabilities
- `footwear-catalog`: colores de la paleta en variantes, copiar tono y rangos por combinación.
- `footwear-variants-inventory`: rangos, filtros y columna fija.
- `warehouse-shipping`: datos de la operadora, tarifas, calculadora y búsqueda.
- `footwear-statistics`: bloque «Métricas» visible en Perspectivas.
- `label-design-printing`: lienzo estable con zoom.
