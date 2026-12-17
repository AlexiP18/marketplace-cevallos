## Context

El código es un campo propio del producto. El IVA es la tasa de la categoría por defecto en la zona Ecuador, que usan los canales de todos los almacenes. El editor de la descripción está dentro del bundle de Vendure.

## Goals / Non-Goals

- Meta: cada regla se aplica en el servidor y la ficha la anticipa.
- Fuera de alcance: un IVA distinto por almacén o por producto, y el tamaño de imágenes de otras descripciones.

## Decisions

- **Regla en el servidor, sin índice único.** El código vive en `product` y el almacén, en la relación con su canal: un índice no puede unir los dos. La revisión corre dentro de la transacción, con un bloqueo por almacén.
- **Los códigos se comparan sin mayúsculas ni espacios de más.** El almacenista los lee iguales.
- **Duplicar conserva el duplicador de Vendure.** Se envuelve para marcar la petición; `ProductCodeService` asigna un código libre (`AS-02-copia`).
- **El control de imagen reemplaza los dos campos con un ajuste del bundle.** Es el mecanismo de ECOMM-135: la compilación falla si Vendure cambia ese código.
- **La imagen recorta en lugar de deformarse.** El editor y la tienda aplican la misma proporción. La tienda la calcula con `width` y `height` después de limpiar el HTML, sin aceptar estilos de la descripción.
- **El IVA lo cambia el superadministrador.** La tasa es una para todos los almacenes; si la cambiara uno, cambiaría los precios de los demás.
- **El PVP se recalcula por defecto.** Es lo que hace la ficha: mantiene el precio sin IVA. La otra opción mantiene el PVP.

## Risks / Trade-offs

- Un PVP escrito a mano puede variar un centavo al recalcularse.
- Al cambiar la tasa se vuelve a indexar todo el catálogo; el buscador tarda unos minutos.
