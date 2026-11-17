## Why
ECOMM-77: https://linear.app/joel-penaloza/issue/ECOMM-77

En el editor de etiquetas, «Plantillas» era una columna angosta a la izquierda del lienzo, con la lista en vertical, que le quitaba ancho al lienzo. Se pidió llevarla arriba y recorrer las plantillas guardadas en una sola fila horizontal.

## What Changes
- «Plantillas» pasa arriba, a todo el ancho, por encima del lienzo y del bloque de propiedades del área o variable. Debajo quedan dos columnas: el lienzo y las propiedades.
- Las plantillas guardadas se muestran en una sola fila con desplazamiento horizontal. Tienen botones «anteriores» y «siguientes», que se desactivan en los extremos, y un contador.
- La plantilla abierta queda resaltada y visible en la fila.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `label-design-printing`: organización del editor de etiquetas.

## Impact
- `labeling/dashboard`: nuevo `template-strip.tsx`; `labeling-page.tsx` cambia de tres a dos columnas.
- Prueba en `test/label-template-strip.test.cjs`.
- Sin cambios en la API ni en los datos.
