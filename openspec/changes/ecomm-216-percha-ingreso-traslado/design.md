## Context

ECOMM-214 separó leer de guardar y dejó la percha del ingreso como destino. ECOMM-209 y ECOMM-211 crearon el dibujo de la percha y el escaneo por cuadro.

## Goals / Non-Goals

- Meta: que el dibujo muestre lo que habrá después de guardar, en la ubicación y en el traslado.
- Fuera de alcance: límite de capacidad por cuadro, y traslado de stock sin QR desde la pantalla (la mutación `moveWarehouseStock` se conserva en el API).

## Decisions

- **El dibujo suma las cajas leídas sin guardarlas.** El total del cuadro es lo guardado más lo pendiente. La marca «+N» distingue lo pendiente con texto, no solo con color. Al guardar cada caja se actualiza el mapa en memoria, para que el número no baje y vuelva a subir.
- **La percha de destino se elimina, no se oculta.** Era un dato que nadie usaba al guardar; dejarlo en el API mantenía dos respuestas a «dónde va esta caja».
- **Una sola tabla en `shared/`.** Catálogo y Bodega dibujan la misma tabla. Cada una conserva sus reglas: precios y creación en Catálogo, ingreso en Bodega.
- **El tope depende del destino.** Dentro de la misma percha se pueden mover todas las cajas. Hacia otra percha solo las libres: las reservas se cuentan por percha.
- **El traslado es entero o nada.** Se envían los códigos exactos que se ven en pantalla. Si una caja ya no está en el origen, no se mueve ninguna.
- **Escanear es opcional.** Sin escanear se registran las cajas con más tiempo en el lugar, y la pantalla lo avisa si se lleva solo una parte.
- **El motivo viaja como código.** El servidor valida el código y arma el texto del kardex; «Otro motivo» exige de 4 a 200 caracteres.

## Risks / Trade-offs

- Un dashboard abierto antes del despliegue que envíe `destinationShelfId` recibe un error de validación hasta recargar.
- Si se trasladan cajas sin escanear, el par registrado puede no ser el que se movió. El aviso lo indica y el conteo cíclico lo detecta.
