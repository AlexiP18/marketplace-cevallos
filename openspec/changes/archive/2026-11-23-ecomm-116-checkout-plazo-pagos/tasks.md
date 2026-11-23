## Implementation
- [x] 1.1 Aviso del plazo de 45 minutos en «Revisar y confirmar».
- [x] 1.2 Contador flotante con actualización al reservar.
- [x] 1.3 Medios de pago en bloques numerados y PayPal bajo el encabezado.
- [x] 1.4 Pruebas, tipos, ESLint y comprobación en el navegador.

## Evidence
- **Navegador (tienda local, cliente de prueba, pedido de Wonderland por $72,50):**
  - en «Revisar y confirmar» aparece el aviso de 45 minutos con los tres pasos;
  - al pulsar «Reservar y pagar a cada taller» aparece el contador flotante (44:24, luego 44:19);
  - los bloques son «1 Paga con PayPal», «o» y «2 Transferencia bancaria» (Wonderland no tiene billetera), más el bloque del comprobante;
  - al desplazarse, los botones de PayPal quedan bajo el encabezado.
  - La reserva de prueba quedó pendiente en la base local; se libera sola al vencer.
- **Pruebas:** `tests/orders/reservation-floating.test.mjs` (2) y `tests/checkout/bank-transfer.test.mjs` (actualizada, con 2 pruebas nuevas). Tienda completa: 142 pruebas, todas en verde.
- **Revisión de la MR:** el aviso y el contador flotante comparten una sola lectura de las reservas por pedido (cada 15 s y al anunciarse un cambio) y un solo reloj de 1 s. Con una reserva nueva, los dos marcaron 44:20 a la vez.
