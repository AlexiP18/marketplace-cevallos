## Implementation
- [x] 1.1 Calificación JNDA única en el registro, en la edición del perfil y en la Shop API, con límite de intentos.
- [x] 1.2 Tienda: aviso en el paso 2 y al registrar; campos alineados; sin constancia final.
- [x] 1.3 Pruebas.

## Evidence
- **Servidor:** `test/seller-jnda.test.cjs` (4 pruebas) y la lista fija de límites actualizada; `tsc --noEmit` sin errores.
- **Tienda:** `tests/seller/registration-jnda.test.mjs` (2 pruebas); 186 pruebas en verde; `tsc` y ESLint sin errores.
- **Pendiente:** revisar la alineación en el navegador.
