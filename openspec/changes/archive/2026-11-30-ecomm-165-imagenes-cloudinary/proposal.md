## Why
ECOMM-165: https://linear.app/joel-penaloza/issue/ECOMM-165

- **Síntoma:** las fotos del taller «Nike» no cargaban en las vistas previas del checkout. Next respondía `"url" parameter is valid but upstream response is invalid`.
- **Diagnóstico:**
  - el 18-11 se trasladaron 4 fotos a la cuenta de Cloudinary del taller, `iddaxcbx`;
  - esa cuenta responde (su `sample.jpg` da 200), pero los originales y las vistas previas trasladados dan 404;
  - las copias del sistema se borraron a los 8 días, como estaba previsto;
  - la tarea que las borra no comprobaba que la foto siguiera en la cuenta del taller.
- **Resultado:** la imagen quedó apuntando a un archivo inexistente, y la tienda mostraba una imagen rota.

## What Changes
- **`deleteMovedCopies`:** antes de borrar una copia del sistema, comprueba con `HEAD` en el CDN que la foto trasladada siga en la cuenta del taller.
  - Si da 404 y el original y la vista previa siguen en disco, la imagen vuelve a esas copias.
  - En ese caso se actualiza el índice de búsqueda y el taller ve en su cuenta de medios «Faltan fotos en tu cuenta de Cloudinary…».
  - Sin una respuesta clara (red, 5xx), la copia se conserva hasta la próxima ejecución.
- **Tienda:** `ProductImage` (con `next/image`) y `ProductThumbnail` muestran un icono de calzado si la foto no carga. Se usan en el resumen del checkout, «Mis pedidos», el carrito y la confirmación del pedido.

## Impact
- **Datos actuales:** las 4 fotos de Nike no se pueden recuperar. Sus archivos ya no existen ni en la cuenta ni en el sistema, así que el taller debe volver a subirlas. No se modificaron datos.
- **Contratos y esquema:** sin cambios.
