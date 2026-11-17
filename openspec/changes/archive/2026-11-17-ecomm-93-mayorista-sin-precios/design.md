## Dónde se aplica la regla
- **Precios:** son los del detal, públicos en la ficha. Ocultarlos en Mayorista B2B es una decisión de presentación: la tienda no los muestra y el mensaje de cotización no los incluye. No hay un precio mayorista en el sistema; lo da cada taller.
- **Identificación para cotizar:**
  - la cotización sale por WhatsApp, fuera de la API, así que el servidor no puede bloquearla;
  - la tienda no pone el número del taller en la tarjeta hasta comprobar en el servidor (`wholesaleQuoteEligibility`, que lee el cliente de Vendure) que hay sesión y una cédula o RUC válida;
  - la identificación se guarda con `saveCustomerIdentification`, que el servidor vuelve a validar (ECOMM-82).

## Flujo del botón
- Sin la condición cumplida, el botón no es un enlace. Al pulsarlo:
  - sin sesión, abre el diálogo de ingreso;
  - con sesión, muestra el formulario de cédula o RUC en la tarjeta.
- Al guardar se vuelve a consultar la condición y aparece el enlace real, que el comprador pulsa. No se abre WhatsApp tras esperar al servidor, porque el navegador lo bloquearía como ventana emergente.
- La consulta es la misma para todas las tarjetas: React Query la hace una vez. Con `staleTime: 0`, al volver del ingreso se vuelve a comprobar.

## Mensaje
El total pasa a ser de pares (`whatsappWholesaleTotal` con `{count}`) y se añade la pregunta por el precio mayorista. Se mantienen la imagen antes de la ficha (vista previa de WhatsApp) y los detalles de ECOMM-83.
