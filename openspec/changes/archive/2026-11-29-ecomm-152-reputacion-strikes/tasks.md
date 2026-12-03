## Implementation
- [x] 1.1 Entidad, migración y reglas puras (máximo, motivos, textos).
- [x] 1.2 Servicio y API: strikes, anulación, restitución y vista previa del pedido.
- [x] 1.3 Bloqueo del taller (`BLOCKED`, sesiones, inicio de sesión, correo) y del cliente (inicio de sesión de la tienda y paso a pagar).
- [x] 1.4 Dashboard: Reputación para el GAD Cevallos y para el taller.
- [x] 1.5 Tienda: Mi cuenta → Reputación y aviso de cuenta bloqueada.
- [x] 1.6 Pruebas.

## Evidence
- **Pruebas:**
  - `test/reputation-ecomm152.test.cjs` (9 pruebas): reglas, inicio de sesión del taller, aprobar y restituir, strikes de clientes de varios talleres, un strike por pedido, anulación y restitución, strikes del taller, inicio de sesión y pago del cliente, y cableado;
  - `test/transactional-emails.test.cjs` ajustada con el correo `seller-blocked`;
  - `tests/account/reputation-ecomm152.test.mjs` de la tienda (3 pruebas).
- **Suites completas:** servidor 425/425 y tienda 200/200.
- **Compilación:** `npm run build` del servidor y del dashboard sin errores; `tsc` de la tienda y del dashboard sin errores propios.
- **Prueba en vivo:**
  - servidor compilado en el puerto 3100 con la migración `1791779700000` aplicada a la base local;
  - el superadministrador registró 3 strikes al taller de pruebas 8: quedó bloqueado, el cuarto y «Aprobar» se rechazaron, anular con el taller bloqueado se rechazó, y «Restituir acceso» lo dejó activo con 0 vigentes;
  - el taller volvió a su estado anterior y se borraron los strikes de prueba.
- **Pendiente (manual):**
  - revisar en el navegador Reputación del superadministrador y del taller, y Mi cuenta → Reputación;
  - el inicio de sesión de un cliente bloqueado en la tienda (cubierto por pruebas unitarias).
