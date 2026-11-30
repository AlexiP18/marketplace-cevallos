## Why
ECOMM-159: https://linear.app/joel-penaloza/issue/ECOMM-159

- En «Mis pedidos», «Método de envío» listaba la parte del envío comunitario que le tocaba a cada taller. El comprador pagó un solo envío comunitario y solo necesita ver su total.
- Los envíos por separado se mezclaban con esas partes.
- «Productos del pedido» mezclaba los pares de todos los talleres: cada línea llevaba el nombre de su taller, pero no había grupos.

## What Changes
- **Módulo puro `account/order-shipping.mjs`:**
  - `shippingParts` junta el envío comunitario en una sola parte, con su total, el transportista, los talleres y el taller de turno;
  - los demás envíos quedan como una parte por taller.
- **«Método de envío»:**
  - una fila «Envío comunitario» con su costo total, su transportista y los talleres del grupo;
  - el aviso del taller de turno, con «Escribir a {taller} por WhatsApp» (ECOMM-160);
  - una fila por cada taller que envía por separado, con su transportista y su costo.
- **«Productos del pedido»:** `linesByWorkshop` agrupa las líneas por taller. Cada grupo lleva un encabezado separador con el nombre del taller y sus pares.

## Impact
- **Datos:** usa `marketplaceShippingDetails` con `consolidatorWhatsapp` (ECOMM-160).
- **Contratos:** ninguno nuevo.
