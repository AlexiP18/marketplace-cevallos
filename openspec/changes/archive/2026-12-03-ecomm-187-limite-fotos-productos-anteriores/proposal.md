## Why
ECOMM-187: https://linear.app/joel-penaloza/issue/ECOMM-187

La revisión del MR !90 señaló que el límite de 4 fotos se revisaba en cualquier actualización del producto, antes del retorno que omite la revisión al habilitar o deshabilitar desde la lista. Un producto anterior con más de 4 fotos no se podía deshabilitar ni asignar a un canal.

## What Changes
- El servidor revisa el límite al crear el producto, al cambiar sus fotos (`assetIds`) o al guardar la ficha.
- Habilitar, deshabilitar o asignar a un canal no revisa fotos ni datos obligatorios.
- Cambiar solo las fotos no exige completar la ficha.

## Impact
- Capacidad: `footwear-catalog` (requisito «Fotos del producto»).
- Código: `product-completeness.subscriber.ts` y su prueba unitaria.
