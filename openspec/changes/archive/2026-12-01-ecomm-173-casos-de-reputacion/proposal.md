## Why
ECOMM-173: https://linear.app/joel-penaloza/issue/ECOMM-173

Al rechazar un comprobante y liberar la reserva, el taller no podía reportar al cliente con la evidencia. El GAD Cevallos no tenía dónde decidir, y el cliente no podía reclamar.

## What Changes
- **Servidor:** entidad `ReputationCase` (migración `1791779900000-reputation-cases`).
  - `reportCustomerFromPayment`: strike y caso con la evidencia del comprobante, copiada con `WarehouseService.proofEvidence`.
  - `decideReputationCase`: mantener, suspender o anular en un reporte; strike al taller o desestimar en un reclamo.
  - `submitReputationClaim` y `myReputationClaims` en la Shop API.
  - La suspensión bloquea el inicio de sesión (`CUSTOMER_SUSPENDED`) y el pago; «Restituir acceso» la levanta.
- **Dashboard:**
  - modal «¿Reportar al cliente?» después de «Rechazar y liberar reserva»;
  - pestaña «Casos» en Reputación con la evidencia y la decisión.
- **Tienda:** reclamos en «Reputación», enlace desde el comprobante rechazado y mensaje de cuenta suspendida.

## Impact
- **Contratos:** API aditiva en Admin y Shop.
- **Migración:** tabla `marketplace_reputation_case`.
- **Decisión:** el cliente pide el strike al taller y lo decide el GAD Cevallos.
