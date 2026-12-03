## Implementation
- [x] 1.1 Mensajes flotantes arriba a la derecha.
- [x] 1.2 Aprobar el pago sin el modal «Pago confirmado».
- [x] 1.3 Un documento de cada tipo.
- [x] 1.4 Pruebas.

## Evidence
- **Pruebas nuevas:** `test/action-toasts-ecomm148.test.cjs` (5 pruebas, con el ajuste del bundle real en `dashboard-bundle-patches`).
- **Pruebas ajustadas:** ECOMM-141, ECOMM-144, ECOMM-146 y la de formularios.
- **Suite del servidor:** 406/406.
- **Tipos:** `tsc` del servidor y del dashboard sin errores.
