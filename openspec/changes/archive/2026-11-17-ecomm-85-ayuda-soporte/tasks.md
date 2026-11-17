## Implementation
- [x] 1.1 Plugin `support`: preguntas y contactos, migración con preguntas iniciales, API y permisos.
- [x] 1.2 Dashboard «Ayuda y soporte»: editor del superadministrador y vista de solo lectura para almacenes.
- [x] 1.3 Tienda `/help` y enlaces desde la barra, el menú, el pie y la ficha.
- [x] 1.4 Pruebas, tipos, build y validación de OpenSpec.
- [x] 1.5 Publicar MR y registrar evidencia en ECOMM-85 (MR !38).

## Evidence
- 1.1:
  - `test/support.test.cjs` (6 pruebas). La migración `SupportCenter1791777500000` cargó 10 preguntas para compradores y 8 para talleres.
  - La Shop API devuelve las 10 publicadas sin sesión, y `supportContact: null` sin contactos.
  - Admin API:
    - jorgito (Nike) lee las 8 de talleres;
    - jorgito no puede listar las ocultas, crear ni guardar contactos;
    - el superadministrador crea una pregunta oculta (la tienda no la ve), la sube un lugar y la borra;
    - se rechazan un correo inválido y una pregunta corta.
- 1.2: dashboard:
  - **superadministrador:** el menú muestra «Ayuda y soporte».
    - El teléfono `123` se rechaza; se guardan los contactos de prueba con formato.
    - Ocultar la primera pregunta la marca «Oculta»; «Bajar» mueve la segunda al tercer lugar.
  - **jorgito:** sin editor, con los enlaces de correo, llamada y WhatsApp, y 8 preguntas en 7 temas.
- 1.3: tienda (Paola), `/es/help`:
  - título «Ayuda y soporte | CalzArte — GAD Cevallos HUB»;
  - secciones de compradores y talleres por tema, sin la pregunta oculta;
  - tarjeta con `mailto:`, `tel:+59332741234` y `https://wa.me/593962646958`;
  - enlaces en la barra y en el pie; la respuesta se abre en el acordeón;
  - 1366 y 390 px sin desplazamiento horizontal.
  - Después se volvieron a publicar y ordenar las preguntas y se borraron los contactos de prueba.
- 1.4:
  - servidor: 202 pruebas, `check-types:dashboard` y `npm run build -w server` (incluye arquitectura y dashboard);
  - storefront: 98 pruebas, `check-types` y `eslint`;
  - `npm run spec:validate`.
- No verificado: dispositivo físico. Producción sin desplegar.

## Pendiente (seguido en Linear ECOMM-85)
- Cargar los contactos reales de soporte técnico desde el dashboard (los proporciona el usuario). Sin contactos, la tienda no muestra esa sección.
