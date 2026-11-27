## Why
ECOMM-149: https://linear.app/joel-penaloza/issue/ECOMM-149

- Alistamiento mostraba un formulario con desplegables y, debajo, una tabla por pedido.
- Un QR que no correspondía solo mostraba un texto rojo pequeño, fácil de pasar por alto mientras se escanea.

## What Changes
- **Lista de pedidos:**
  - a la izquierda, tarjetas en una columna con el estado (Alistando n/m, Por alistar, Sin percha o Listo) y el avance;
  - orden: en curso, por alistar, bloqueados y listos;
  - un buscador por pedido, producto, código o SKU (`pick-orders.ts`).
- **Botón de QR:** cada tarjeta tiene a la derecha un botón con el icono de QR que abre la cámara en un diálogo, para ese pedido. Al validar un par, la cámara se cierra (`CodeScanner` con `autoStart` y `onClose`).
- **Detalle:** a la derecha, el pedido elegido.
  - Pulsar una fila fija la percha del siguiente QR; si no, se asigna sola (`pickTarget`).
  - Incluye el ingreso con lector USB.
- **Par que no corresponde:**
  - toda la imagen de la cámara se marca en rojo con «NO CORRESPONDE» y el motivo;
  - suenan dos tonos graves y vibra el celular (`scan-feedback.ts`);
  - queda una alerta roja en el diálogo y aparece un mensaje flotante.
- El servidor sigue validando canal, pedido, percha y cantidad.
