## Implementation
- [x] 1.1 Tipos y logos de transportistas, edición solo del superadministrador.
- [x] 1.2 Preferencias del almacén y costo de la entrega propia.
- [x] 1.3 Envío comunitario rotativo con turnos.
- [x] 1.4 Origen en Tungurahua, peso en libras, interruptor en la cabecera.
- [x] 1.5 Tabla referencial por provincia y calculadora.
- [x] 1.6 Checkout con logos y taller de turno.
- [x] 1.7 Pruebas.

## Evidence
- **Servidor:** `test/shipping-ecomm138.test.cjs` (8 pruebas); 365 pruebas en verde; `tsc` del servidor y del dashboard sin errores.
- **Tienda:** prueba del checkout actualizada; 187 pruebas en verde.
- **Compilación:** `npm run build` del servidor con dashboard. Los cuatro ajustes de ECOMM-135 están en el bundle compilado. `next build` de la tienda sin errores.
- **Prueba local:** API de la rama en el puerto 3100 con la base de desarrollo; las migraciones se aplicaron.
  - El superadministrador agregó una cooperativa con logo y luego la eliminó.
  - Un almacén no puede agregar transportistas ni cambiar la tarifa de una operadora. Sí puede dejar de ofrecer uno y cambiar el costo de su entrega propia.
  - Se rechaza Quito como cantón y se guarda Ambato con 2,20 lb.
  - El interruptor de envío comunitario funciona.
  - El checkout cotiza por taller con tipo y logo. En modo comunitario: transportistas sin entrega propia, sin taller asignado, y la elección guardada con su costo ($11,10). La promoción de envío gratis local lo deja en $0.
  - Se restauraron los datos tocados.
- **Pendiente:**
  - asignación del turno en una reserva real (cubierta con pruebas unitarias);
  - ver el dashboard en el navegador.
