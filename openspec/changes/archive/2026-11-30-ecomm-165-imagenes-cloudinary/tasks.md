## Implementation
- [x] 1.1 Diagnóstico de las fotos de Nike (CDN, copias del sistema, registros pendientes de borrado).
- [x] 1.2 Comprobar la cuenta del taller antes de borrar la copia del sistema y restaurarla si falta.
- [x] 1.3 Respaldo visual en la tienda.
- [x] 1.4 Pruebas.

## Evidence
- **Pruebas:**
  - `test/seller-media-account.test.cjs`: foto ausente (restaura, no borra, avisa), foto presente (borra como antes) y respuesta 503 (reintenta);
  - `tests/catalog/product-image-ecomm165.test.mjs`.
- **Comprobación manual:** `curl` al CDN de `iddaxcbx` → 404 en los 4 archivos y 200 en `sample.jpg`. En `static/assets` no quedan los originales.
- **Pendiente:** el taller Nike debe volver a subir sus 4 fotos.
