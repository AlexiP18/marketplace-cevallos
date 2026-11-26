## Why
ECOMM-137: https://linear.app/joel-penaloza/issue/ECOMM-137

En Multivendedor → Vendedores:
- las solicitudes nuevas quedaban en las últimas filas;
- el motivo del rechazo se pedía con una ventana del navegador;
- en la ficha del vendedor, los enlaces largos de redes sociales se montaban unos sobre otros.

## What Changes
- **Servidor:**
  - `SellerProfileService.findAll` ordena primero las solicitudes `PENDING_APPROVAL`; después, el orden elegido en la tabla o las más recientes.
  - `reject` y `suspend` exigen un motivo de 10 a 1000 caracteres (`status-reason.ts`, módulo puro compartido con el dashboard).
- **Dashboard:**
  - `SellerStatusDialog`: modal con el motivo para rechazar y suspender, validado antes de enviar.
  - Las redes sociales se muestran en su propio bloque, una por fila, recortadas y con enlace (WhatsApp por wa.me).
  - La cabecera de la ficha se acomoda en pantallas angostas.

## Impact
- **API:** `rejectSellerProfile` y `suspendSellerProfile` mantienen su firma, pero responden con un error si falta el motivo. El único cliente es el dashboard.
