## Context

Una compra a varios talleres es un pedido principal con un pedido por taller. Al cancelarse el de un taller, sus líneas quedan en cantidad 0; el principal conserva las cantidades. El motivo queda en `history_entry`.

## Goals / Non-Goals

**Goals:** que el cliente reconozca cada compra y a sus talleres sin abrirla; que cada aviso esté en la fila de su taller; que el taller sepa de un strike al momento.

**Non-Goals:** un botón para que el cliente cancele un pedido: la tienda no lo tiene; cambiar los plazos o las reglas de los strikes.

## Decisions

- **Número calculado en el servidor:** posición de la compra según el momento de su reserva, que no cambia. `orderPlacedAt` se descartó como base porque queda vacío en compras canceladas antes de cerrarse.
- **Quién canceló:** con un comprobante enviado o una cancelación hecha desde el dashboard, el taller. Si la reserva venció sin comprobante, el cliente.
- **Una compra en varios grupos:** con un taller pagado y otro cancelado, sale en los dos. Repartirla en uno solo escondería el otro.
- **«Por confirmar»:** grupo aparte para lo que espera el pago; solo aparece si hay alguno.
- **Bloqueo del perfil:** se levanta para lo ya cobrado si otro taller de la misma compra se canceló. Si un taller todavía espera o revisa el pago, sigue.
- **Texto del estado en pantallas táctiles:** ahí no hay cursor, así que «Reserva cancelada» y «Reserva vencida y liberada» se muestran bajo el código.
- **Aviso de strike con `ReadOrder`:** es el permiso común a todo el personal. El taller sale del canal activo, no de la petición. Reputación solo se enlaza a quien administra el taller.

## Risks / Trade-offs

- [El taller despacha a un nombre o celular que el cliente cambió después de pagar] → la dirección del pedido no cambia con el perfil; solo pasa en compras con otro taller cancelado.
- [Un strike registrado con el dashboard cerrado hace más de 7 días, en un navegador nuevo] → no abre el modal; sigue en Reputación.
