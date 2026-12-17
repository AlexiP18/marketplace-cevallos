## 1. Datos
- [x] 1.1 Migración `1791780700000-warehouse-label-replacement`: QR anulado y su reemplazo, código de motivo y notas del kardex protegidas.

## 2. Servidor
- [x] 2.1 Reemplazo de un QR legible y por descarte, con clave de solicitud.
- [x] 2.2 Reimpresión con el QR vigente e historial por par.
- [x] 2.3 Ajuste con código de motivo.
- [x] 2.4 Corrección de lecturas con teclado latinoamericano.

## 3. Dashboard
- [x] 3.1 Campo para lector USB en cada lector con cámara.
- [x] 3.2 Motivo del ajuste en Recepción y código en el kardex.
- [x] 3.3 Reemplazo de QR en «Control de pares» y tarjeta «QR ilegible».

## 4. Verificación
- [x] 4.1 Prueba de integración `warehouse-relabel.integration.ts` sobre una copia temporal de PostgreSQL.
- [x] 4.2 Pruebas unitarias `ecomm202.test.cjs`.
