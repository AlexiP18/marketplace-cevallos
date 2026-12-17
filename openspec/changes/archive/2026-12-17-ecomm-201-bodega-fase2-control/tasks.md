## 1. Datos
- [x] 1.1 Migración `1791780600000-warehouse-pair-control`: zona de cuarentena, CHECK de estados y conteos.

## 2. Servidor
- [x] 2.1 Estados y transiciones nuevas en `pair-states.ts`.
- [x] 2.2 Aislar, reclasificar y volver a percha; retiro de un par alistado.
- [x] 2.3 Baja perdida o anulada y recuperación de un perdido.
- [x] 2.4 Devolución a percha o cuarentena con cambio de talla opcional.
- [x] 2.5 Conteo cíclico: abrir, escanear, anular y aplicar.

## 3. Dashboard
- [x] 3.1 «Control de pares»: consulta de un QR con historial y acciones, pares aislados y conteo cíclico.

## 4. Verificación
- [x] 4.1 Prueba de integración `warehouse-control.integration.ts` sobre una copia temporal de PostgreSQL.
- [x] 4.2 Pruebas unitarias de estados, permisos y migración (`ecomm201.test.cjs`).
