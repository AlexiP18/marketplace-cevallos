## Context

Cada par de Bodega tiene su QR y su estado; solo los que están en percha se venden. `warehouse_receipt` es un ingreso por variante y su lote reúne sus QR. El stock anterior a los QR sigue en ubicaciones que no son perchas.

## Goals / Non-Goals

- Meta: resolver desde una sola lista los pares que aún no tienen percha.
- Fuera de alcance: ubicar varias cajas sin leer cada una. Cada par se ubica escaneando su etiqueta, y así la posición registrada es la real.

## Decisions

- **Unir no crea otro ingreso.** Los ingresos elegidos comparten `groupId` y `groupName`. Conservan su lote, sus QR y su asiento, así que las etiquetas ya impresas siguen sirviendo.
- **Rechazar anula los pares.** Cada par sin percha del ingreso pasa a `ANULADO` con su evento, y el stock baja con un asiento por ingreso. Los pares ya ubicados no cambian. No se puede deshacer, por eso pide motivo y nota y es solo del Administrador.
- **El stock anterior sin QR también aparece.** Al unirlo pasa a recepción y recibe sus QR; al rechazarlo baja lo que no esté reservado. Las dos acciones son del Administrador, como la serialización existente.
- **Imprimir «solo recepción».** El enlace del panel lleva `solo=recepcion`, y el servidor cuenta e imprime solo los QR de pares sin percha. Reimprimir desde «Ingresos con QR» sigue llevando el ingreso completo, sin los anulados.
- **Una hoja por producto.** Etiquetas trabaja con un producto a la vez; una selección con varios abre una lista de hojas.
- **Los modales tienen dirección.** `?pestana=ubicar` y `?pestana=existencias` abren los modales, así que los enlaces anteriores siguen sirviendo.
- **Tabla de variantes en una consulta.** La tabla solo necesita id, SKU, opciones y stock; la lista general traía el producto entero en páginas en serie.

## Risks / Trade-offs

- Un par rechazado por error necesita otro ingreso, con otro QR.
- Un ingreso unido se lista completo en «Ingresos con QR» aunque pase del límite de filas.
