## Why
ECOMM-160: https://linear.app/joel-penaloza/issue/ECOMM-160

- El resumen del checkout fallaba en el navegador con `MISSING_MESSAGE: Checkout.summaryWorkshopLink`: el texto del enlace del taller (ECOMM-156) no existía en ningún idioma.
- El costo del envío comunitario se repartía según el peso; debe repartirse en partes iguales entre los talleres del grupo.
- El comprador no sabía qué taller tenía el turno del envío comunitario, ni cómo escribirle.
- El resumen no distinguía qué talleres iban en el envío comunitario.

## What Changes
- **Textos:**
  - `summaryWorkshopLink` y los textos nuevos en `es`, `en` y `de`;
  - una prueba de i18n comprueba que cada clave literal usada por un componente exista en los tres idiomas.
- **Reparto:** `apportionEqually` reemplaza a `apportionByWeight`, en la cotización y al reservar. El centavo sobrante va al taller que consolida. El envío por separado sigue yendo completo a su taller.
- **Taller de turno:**
  - `MarketplaceCommunityShipping.turn` (`CommunityShipmentService.upcomingTurn`): el siguiente de la rotación, con su WhatsApp. Se confirma al reservar.
  - `MarketplaceShippingOption.consolidatorWhatsapp`: el taller que hace la entrega propia.
  - `OrderShippingDetail.consolidatorWhatsapp`: el taller de turno del pedido ya reservado.
  - El WhatsApp sale de `whatsappNumber` (redes del taller o su teléfono), que comparte con el pago (ECOMM-123).
- **Paso 2:** el bloque del envío comunitario muestra el taller de turno, o el de la entrega propia, con «Escribir por WhatsApp».
- **Resumen:** bajo el nombre de cada taller del grupo, el badge «Envío comunitario» con un icono de información (`InfoHint`: se abre al pasar el cursor, al enfocarlo o al tocarlo).
- `marketplaceWorkshop` de cada línea incluye `channelId`.

## Impact
- **Contratos:** campos nuevos y opcionales en la Shop API. Ninguno se quita.
- **Esquema y datos:** sin migraciones. Los pedidos ya reservados conservan el reparto con el que se reservaron.
