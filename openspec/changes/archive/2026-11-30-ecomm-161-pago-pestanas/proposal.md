## Why
ECOMM-161: https://linear.app/joel-penaloza/issue/ECOMM-161

- Con varios talleres, el paso «Pago» apilaba un bloque largo por taller, y no se veía de un vistazo qué faltaba pagar.
- El campo del cupón quedaba entre los botones de WhatsApp y los medios de pago, lejos del importe al que se aplica.

## What Changes
- **Pestañas:** con dos o más talleres, cada uno va en su pestaña (`Tabs` de Base UI).
  - La pestaña lleva el nombre del taller y un badge de estado: por pagar, en revisión, pagado o rechazado (`workshopPaymentStatus`).
  - Cada estado tiene su color y su icono.
  - Al pasar el cursor por el badge, un tooltip explica el estado y qué hacer. La misma ayuda aparece arriba del panel, porque en el celular el tooltip no se abre.
- **Pestaña inicial:** se abre la del primer taller con algo por hacer, primero los rechazados y después los que faltan pagar (`initialPaymentTab`).
- **Paneles:** siguen montados, así un comprobante a medias no se pierde al cambiar de pestaña.
- **Cupón:** va dentro del bloque de su taller, justo bajo el importe que se paga a ese taller.
- **Con un solo taller:** sin pestañas, como antes.

## Impact
- **Componentes nuevos:** `components/ui/tabs.tsx` y `components/ui/tooltip.tsx`.
- **Contratos y datos:** sin cambios.
