## Implementation
- [x] 1.1 Decodificador compartido (BarcodeDetector o ZXing) para QR y Code 128; retirar `jsqr`.
- [x] 1.2 Consulta de solo lectura `warehouseScanLookup` limitada al canal activo.
- [x] 1.3 Lector en Recepción, Ubicar, Traslado, Existencias, Kardex y Alistamiento continuo.
- [x] 1.4 Pruebas, tipos del dashboard, build y documentación.
- [x] 1.5 Verificación en el navegador en vista de celular con cámara simulada.
- [x] 1.6 Publicar MR (!18) y registrar evidencia en ECOMM-65.

## Evidence
- 1.4: `node --test test/*.test.cjs` → 121 aprobadas. Incluye `code-scan` (Code 128 de un SKU real, QR `SBX1:`, cuadro vacío) y la consulta de etiqueta sin bloqueo y por canal. `check-types:dashboard` y `npm run build -w server` sin errores; ZXing queda en un archivo aparte.
- 1.2: con el servidor local y datos de Nike:
  - el QR y el SKU (sin importar mayúsculas) resuelven la variante;
  - el SKU de otro taller y un QR no emitido se rechazan;
  - el número de lecturas de alistamiento no cambia.
- 1.5: dashboard a 390×844 px por CDP, con `getUserMedia` sustituido por un canvas (ruta ZXing, sin BarcodeDetector):
  - QR en «¿Dónde está este par?»: filtra y muestra P-B01;
  - Code 128 en Recepción: selecciona la variante;
  - QR en Kardex: deja 1 movimiento;
  - en Alistamiento, sin elegir línea, valida «1 de 1» en P-A02 con la cámara aún abierta y el pedido se despacha;
  - sin excepciones en la página.
- 1.6: MR !18 (pipeline #3068686204 aprobado). Evidencia en ECOMM-65.
- No verificado: lectura con un celular real por HTTPS (producción o túnel) y etiquetas impresas en una impresora térmica; producción sin desplegar. Queda como pendiente en ECOMM-51 (QA móvil y por roles).
