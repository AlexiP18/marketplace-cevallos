## Implementation
- [x] 1.1 Servidor: institución activa, billeteras declaradas, redes normalizadas, orden de instituciones y campo GraphQL.
- [x] 1.2 Dashboard: billeteras declaradas en alta, edición y detalle; redes con usuario.
- [x] 1.3 Tienda: selector de institución, billeteras, cuenta secundaria, validación de redes y navegación del formulario.
- [x] 1.4 Pruebas, nota de actualización y prueba en el navegador.
- [x] 1.5 Builds, MR y evidencia en ECOMM-95.

## Evidence
- **API local:** el registro rechaza:
  - sin modalidades;
  - billetera `PAYPHONE`;
  - la institución «Banco Pichincha» (no está en el catálogo);
  - un enlace de Facebook en Instagram.

  Los perfiles anteriores leen `billeterasDigitales: []`.
- **Navegador** (`/es/seller-registration`):
  - un enlace de Facebook en Instagram muestra el error en el paso 1;
  - con «@calzados.prueba» avanza;
  - el paso 4 llega sin errores;
  - solo DeUna y Peigo bastan;
  - «produccion» encuentra «BANCO DE LA PRODUCCION S.A.» y «guayaquil banco» encuentra «BANCO GUAYAQUIL S.A.»;
  - la cuenta secundaria vacía muestra sus cuatro errores y una cédula inválida el suyo.
- **Registro completo:**
  - redes guardadas como `https://www.instagram.com/calzados.prueba`, `https://www.facebook.com/calzadosprueba` y `https://www.tiktok.com/@calzados.prueba`;
  - `billeterasDigitales` guardado como `["DEUNA","PEIGO"]`;
  - instituciones con su nombre del catálogo;
  - secundaria con titular y RUC;
  - el resumen muestra DeUna y Peigo.
- **Checks:**
  - servidor: 229 pruebas;
  - tienda: 122 pruebas;
  - lint y tipos;
  - builds de la tienda (95 páginas) y del servidor (dashboard incluido);
  - `spec:validate` y `upgrade:validate`.
