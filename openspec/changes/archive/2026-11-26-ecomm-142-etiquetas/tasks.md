## Implementation
- [x] 1.1 Variables en pestañas, con los datos del negocio, QR de enlaces e íconos.
- [x] 1.2 Editar y eliminar el área junto a «Guardar plantilla».
- [x] 1.3 Código de barras visible en el lienzo.
- [x] 1.4 PDF más rápido y con barra de progreso.
- [x] 1.5 Pruebas.

## Evidence
- **Servidor:** `test/labels-ecomm142.test.cjs` (8 pruebas) y las pruebas de etiquetas actualizadas; 381 pruebas en verde.
- **Medición local:** 200 etiquetas con QR y código de barras: el renderizado anterior por etiqueta (158 ms) daba unos 32 s; el nuevo PDF, 4,9 s y 334 KB.
