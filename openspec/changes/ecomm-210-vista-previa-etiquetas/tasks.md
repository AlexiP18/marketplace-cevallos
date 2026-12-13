## 1. Corrección

- [x] 1.1 Resultado y motivo del fallo leídos después del estado, y espera del resultado en el dashboard.
- [x] 1.2 Solo las variantes con etiquetas en la petición y en la validación.
- [x] 1.3 Imágenes incrustadas desde sus bytes y un solo dibujo por etiqueta.

## 2. Verificación

- [x] 2.1 Pruebas unitarias (`ecomm210.test.cjs`); 4 de 5 fallan con el código anterior.
- [x] 2.2 Integración `marketplace`, con el Worker real.
- [x] 2.3 PDF de 37 etiquetas sobre una copia de la base: mismas 4 páginas, píxel a píxel, de 47 a 14 segundos.
