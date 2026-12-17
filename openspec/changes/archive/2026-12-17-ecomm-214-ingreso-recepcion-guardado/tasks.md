## 1. Servidor

- [x] 1.1 Ingreso siempre a recepción, con percha de destino (migración y API).
- [x] 1.2 Aviso de ingreso parecido en las últimas 24 horas.
- [x] 1.3 Lectura de caja con ficha, posición y regla de ubicación compartida.

## 2. Dashboard

- [x] 2.1 Variante desde el producto en «Reponer o ajustar stock».
- [x] 2.2 Pasos tras el ingreso y lector con la percha de destino.
- [x] 2.3 Lista por guardar, última lectura y pregunta al salir.
- [x] 2.4 Detalle de la percha: orden de los bloques y filtros.
- [x] 2.5 «Gestionar variantes», ficha de la variante y recorrido guiado.

## 3. Verificación

- [x] 3.1 Pruebas unitarias (`ecomm214.test.cjs`) y suite completa.
- [x] 3.2 Integraciones de Bodega, checkout, cupones, reputación, cancelación parcial y despacho comunitario.
- **Pendiente (3.4):** `catalog-search` (falla igual sin este cambio) y `reservation-recovery` (necesita la imagen del Worker).
- [x] 3.3 Prueba en el navegador sobre una copia de la base.
