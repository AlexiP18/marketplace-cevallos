## Implementation
- [x] 1.1 La tienda no abre sesión a administradores ni a usuarios de talleres (N1).
- [x] 1.2 Cerrar sesiones al restablecer o cambiar la contraseña (B4).
- [x] 1.3 Restablecer la contraseña con la cuenta bloqueada o suspendida (B8).
- [x] 1.4 Límite y mensaje único en cupones (B1).
- [x] 1.5 Estados de «Mis pedidos» en una sola consulta (B5).
- [x] 1.6 Pruebas de comportamiento (`test/ecomm175.test.cjs`).

## Evidence
- **Pruebas:** `test/ecomm175.test.cjs` (5), más los ajustes en `reputation-ecomm152`, `seller-lifecycle-security` y `coupons.integration`.
- **Pendiente:**
  - una prueba de integración con una sesión de taller real en la Shop API;
  - decidir B2.
