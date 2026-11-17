## Why
ECOMM-79: https://linear.app/joel-penaloza/issue/ECOMM-79

En el editor de etiquetas, «Propiedades de la etiqueta» (Nombre, Ancho, Alto, Margen y Cruces de corte) estaba arriba del lienzo, en una fila con desplazamiento horizontal. Ocupaba espacio sobre el lienzo y quedaba lejos de las demás propiedades. Se pidió llevar el bloque a la columna derecha, encima de las propiedades de la variable.

## What Changes
- «Propiedades de la etiqueta» pasa a la columna derecha, encima del panel del área o variable seleccionada.
- **Distribución de los campos:** Nombre y Margen ocupan todo el ancho, Ancho y Alto van lado a lado, y Cruces de corte va debajo.
- La columna izquierda queda con «Variables y contenido», «Áreas de la etiqueta» y el lienzo, que sube.
- En pantallas angostas, el editor sigue en una columna: el lienzo primero y debajo las propiedades.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `label-design-printing`: organización del editor de etiquetas.

## Impact
- `labeling/dashboard/labeling-page.tsx`: solo cambia de lugar el bloque; los campos y su validación no cambian.
- Prueba en `test/label-template-strip.test.cjs`.
- Sin cambios en la API ni en los datos de las plantillas.
