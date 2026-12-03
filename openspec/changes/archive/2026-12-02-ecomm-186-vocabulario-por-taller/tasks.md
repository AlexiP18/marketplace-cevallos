## Implementation
- [x] 1.1 Módulo `catalog-vocabulary.ts` compartido por servidor y dashboard.
- [x] 1.2 Entidad, migración, servicio y API admin.
- [x] 1.3 Validación de los campos del producto.
- [x] 1.4 Diálogo «Administrar» y uso en precios, clasificación y variantes.
- [x] 1.5 Pruebas.

## Evidencia
- Servidor: 512 pruebas sin fallos (incluye `test/footwear-vocabulary-ecomm186.test.cjs`). `npm run build` sin errores.
- Navegador (copia aislada, almacén «taller-desarrollo»):
  - Suela «Poliuretano» agregada.
  - «Juvenil 30–35» rechazado con «Se cruza con Mediano (27–36)».
  - Rango «Bebé (16–20)» agregado.
  - Estilo «Mocasines» agregado y elegido.
  - El producto 87 guarda Poliuretano y Mocasines sin error.
  - Enviar el diálogo no envía el formulario del producto.
- Base de desarrollo: la migración se aplicó al reiniciar el servidor de desarrollo; la tabla está vacía.
- Pendiente: el rechazo de un valor de otro taller se probó solo con pruebas unitarias, no con dos cuentas de almacén en el navegador.
