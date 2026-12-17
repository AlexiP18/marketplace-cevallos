## Context

El ajuste por cantidad es anterior a los QR (ECOMM-200). Cada par tiene hoy su código, y seis almacenes conservan existencias de antes.

## Goals / Non-Goals

- Meta: que ningún par llegue a una percha sin QR.
- Fuera de alcance: serializar las existencias anteriores, que ya se hace en «Ingresos con QR».

## Decisions

- **Se conserva `adjustWarehouseStock`** para descontar. Un almacén con pares anteriores al QR necesita registrar los que ya no están.
- **La regla está en el servidor.** La pantalla solo deja de ofrecer la suma.
- **Una talla «ya ingresada»** tiene un par que no se anuló, o existencias anteriores al QR. Un ingreso rechazado no cuenta.
- **El servidor no rechaza el primer ingreso de una talla.** «Gestionar variantes» usa la misma mutación para registrarlo.
- **Con un filtro puesto, la tabla quita las columnas que ninguna fila a la vista usa.**

## Risks / Trade-offs

- Un cliente propio de la API que sume con `adjustWarehouseStock` recibirá un error. No hay ninguno en el repositorio.
