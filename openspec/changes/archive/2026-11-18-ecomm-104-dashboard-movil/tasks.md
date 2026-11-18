## Implementation
- [x] 1.1 Orden inicial de columnas en Productos y Pedidos.
- [x] 1.2 `responsive.css`: selectores, campos de 16 px, casillas y botón del menú.
- [x] 1.3 Kardex en tarjetas y aviso en Etiquetas.
- [x] 1.4 Prueba y verificación a 390×844.
- [x] 1.5 Checks completos y MR.

## Evidence
- **Revisión inicial (390×844, taller Nike, 20 pantallas):** ninguna se desborda. Campos de menos de 16 px: 28/28 en Mi almacén, 40/40 en la ficha del producto y 52/52 en Tabla de tallas. Kardex con scroll lateral de 294/1173 px.
- **Después de los cambios:**
  - 0 campos de menos de 16 px en Mi almacén, Kardex, Etiquetas, Pagos y despacho, Productos y Pedidos; en la ficha del producto, 9/40 (componentes de Vendure).
  - El kardex no necesita desplazamiento lateral.
  - La flecha del selector de Pagos y despacho está en la misma línea.
- **Usuario de taller sin preferencias** (creado y borrado en local): Productos muestra foto y nombre; Pedidos, código y cliente.
- **Nike** conserva su orden guardado, también en el servidor.
- **Checks:**
  - servidor: 260 pruebas, con 4 de `dashboard-mobile`;
  - tipos del servidor y del dashboard;
  - build, con las reglas en el CSS compilado;
  - `deployment-checks`;
  - `spec:validate`.
