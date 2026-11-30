## Implementation
- [x] 1.1 Regla y conteo de ventas en curso en el servidor.
- [x] 1.2 Bloqueo de suspender y de editar (superadministrador).
- [x] 1.3 Dashboard: botones bloqueados y aviso.
- [x] 1.4 Pruebas.

## Evidence
- **Pruebas:**
  - `test/seller-profile-update.test.cjs` (2 nuevas): la regla, el bloqueo de edición y suspensión, el taller que edita lo suyo y el dashboard;
  - `test/seller-jnda.test.cjs` ajustada.
- **Tipos:** `tsc` del servidor y del dashboard.
- **Pendiente (manual):** abrir en el dashboard un taller con un pedido por pagar.
