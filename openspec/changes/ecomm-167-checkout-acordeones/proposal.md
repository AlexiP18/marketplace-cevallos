## Why
ECOMM-167: https://linear.app/joel-penaloza/issue/ECOMM-167

- **Paso 4:** con varios talleres, «Método de pago» juntaba todos los medios en una sola línea («Transferencia a GUSMAR · Billetera a Rossy…»). Además, «Editar» abría el paso pero dejaba la página donde estaba.
- **Paso 5:**
  - con muchos talleres, las pestañas no cabían;
  - al pagar a un taller, el comprador tenía que buscar el siguiente;
  - el cupón se escondía detrás de una pregunta.
- **Comprobante reenviado:** tras un rechazo con la reserva retenida, el comprador reenviaba el comprobante sin una confirmación visible de que volvía a revisión.

## What Changes
- **Revisión:** una fila por taller con el icono y el nombre de su medio de pago.
- **«Editar»:** abre el paso y desplaza la página hasta él. Cada paso tiene `id="checkout-step-…"` y `scroll-mt`.
- **Paso 5:**
  - un acordeón por taller, con el nombre, el badge de estado (con su ayuda al pasar el cursor) y el importe en el encabezado;
  - el panel sigue montado al cerrarse;
  - `nextPaymentPanel` abre el siguiente taller pendiente cuando uno pasa a «en revisión» o «pagado».
- **Cupón:** el campo queda abierto desde el inicio, sin robar el foco.
- **Aviso:** al reenviar un comprobante rechazado, un `toast` arriba a la derecha dice que el pago se revisa de nuevo.

## Impact
- **Datos y contratos:** ninguno nuevo.
- **Componentes:** el paso 5 deja de usar `Tabs` y usa `Accordion`. El componente `components/ui/tabs.tsx` se conserva.
