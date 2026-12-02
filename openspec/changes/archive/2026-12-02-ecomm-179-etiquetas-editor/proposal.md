## Why
ECOMM-179: https://linear.app/joel-penaloza/issue/ECOMM-179

- Pulsar una plantilla abría el editor, cuando solo se quería elegirla para generar etiquetas.
- Al agregar o editar una variable, las demás se dibujaban un momento con otro tamaño.
- El editor no tenía una estructura fija y las áreas no decían su nombre.
- Faltaba distinguir las variables de «Mi negocio» sin datos.
- «Texto de barras» repetía el SKU.
- El mensaje al generar sin plantilla confundía.
- La vista previa se regeneraba con cada edición de la hoja.

## What Changes
- **Plantillas:** la tarjeta solo elige la plantilla. «Editar» y «Eliminar» van en el encabezado del bloque.
- **Lienzo:** se conserva la última vista dibujada y la variante de ejemplo mientras se actualiza.
- **Editor en tres columnas:** propiedades, áreas y variables a la izquierda; el lienzo con zoom en el centro; las propiedades del área a la derecha.
- **Tooltip:** cada área muestra su nombre al detener el mouse.
- **Variables sin datos:** «Página web» y los QR de redes se desactivan si «Mi almacén» no tiene ese dato.
- **Texto de barras:** se quita de la pestaña Códigos. Las plantillas guardadas que lo usan se siguen imprimiendo.
- **Mensaje:** «Elige una plantilla en Plantillas para generar las etiquetas».
- **Vista previa:** «Aplicar cambios» aplica la hoja.

## Impact
- Solo el dashboard. Sin cambios de contratos ni migraciones.
