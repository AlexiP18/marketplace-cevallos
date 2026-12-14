## Context

ECOMM-200 creó los pares con QR y la ubicación por escaneo. El ingreso directo a percha es anterior y quedó como atajo.

## Goals / Non-Goals

- Meta: que un par nuevo solo se venda con una posición confirmada por escaneo.
- Fuera de alcance: cambiar los pares que ya están en percha, y ubicar cajas sin leerlas.

## Decisions

- **La percha es un destino, no una ubicación.** Se guarda en el ingreso porque entre registrar y ubicar se cambia de pantalla para imprimir, y puede ubicar otra persona. Si la percha se desactiva, el destino deja de mostrarse.
- **El atajo se quita del API, no solo de la pantalla.** El servicio ya no tiene un camino que cree pares `EN_PERCHA` desde un ingreso. La serialización del stock anterior lo conserva: esas cajas ya estaban en la percha.
- **Leer no escribe.** La lectura usa `warehouseScanLookup`, que aplica la misma regla que `placeWarehousePair` (`placementBlock`). Así una caja que no se puede ubicar se rechaza al leerla.
- **Guardar caja por caja.** Se envía una mutación por caja en lugar de un lote atómico: si una falla, las demás quedan guardadas y esa sigue en la lista con su motivo.
- **La lista vive en el modal.** No se guarda en el navegador ni en el servidor. Cerrar el modal, seguir un enlace o cerrar la pestaña pregunta antes.
- **Elección de variante con las variantes existentes.** Los pasos salen de `footwearVariantGrid` y de los grupos de opciones del producto. Un paso con una sola opción se elige solo. Crear variantes sigue en «Gestionar variantes».
- **El ingreso repetido avisa, no bloquea.** Dos entregas iguales en un día son posibles. Un ingreso rechazado no cuenta.

## Risks / Trade-offs

- Un dashboard abierto antes del despliegue que envíe `shelfId` recibe un error de validación hasta recargar.
- El bloque de stock nativo también tenía el umbral de agotado y el control de inventario; dejan de editarse en la ficha de la variante.
