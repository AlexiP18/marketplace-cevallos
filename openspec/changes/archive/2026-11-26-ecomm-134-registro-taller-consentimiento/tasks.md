## Implementation
- [x] 1.1 Documentos legales versionados con huella y política pública.
- [x] 1.2 Evidencia `seller_consent`, verificación en el registro y consulta del superadministrador.
- [x] 1.3 Cuenta bancaria única en el registro y en la edición del perfil.
- [x] 1.4 Tienda: aviso de Cevallos, identificador, dirección, comprobación de cuenta y tres modales con rechazo que borra el formulario.
- [x] 1.5 Pruebas, builds y prueba de punta a punta.

## Evidence
- **Servidor:** `test/seller-consent.test.cjs` (5 pruebas); 336 pruebas en verde. Build con dashboard sin errores.
- **Tienda:** `tests/seller/registration-consent.test.mjs` (7 pruebas); 184 pruebas en verde. `next build` completo sin errores.
- **Punta a punta en local** (API de esta rama en el puerto 3100, base de desarrollo):
  - la migración se aplicó;
  - se rechazaron el registro sin consentimientos, con una huella distinta y con la cuenta de Wonderland escrita con otro formato, sin crear nada;
  - el registro válido quedó pendiente con 3 filas de evidencia;
  - el superadministrador ve las 3 aceptaciones verificadas, y sin sesión no se ven;
  - la tienda compilada muestra `/es/tratamiento-de-datos` y el registro con los documentos del servidor.
- **Pendiente:**
  - revisión jurídica de los textos;
  - prueba de los modales en el navegador;
  - comprobar la IP real detrás de nginx en producción (en desarrollo, la API no confía en el proxy y guarda `::1`).
