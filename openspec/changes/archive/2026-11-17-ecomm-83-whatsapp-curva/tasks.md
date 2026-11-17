## Implementation
- [x] 1.1 Mensaje de WhatsApp con imagen, curva y total en la tarjeta mayorista.
- [x] 1.2 Pruebas, tipos, lint y validación de OpenSpec.
- [x] 1.3 Publicar MR y registrar evidencia en ECOMM-83 (MR !36).

## Evidence
- 1.1: `tests/seller/whatsapp-curve.test.mjs` (4 pruebas). Navegador (Paola, catálogo Mayorista, 1366 px):
  - **Samba sin curva:** el mensaje de ECOMM-72.
  - **Samba con 6 pares de la talla 28:**
    - «Quiero comprar al por mayor «Samba»»;
    - «Color: Negro / Blanco · Capellada: Cuero · Suela: TR»;
    - «Imagen: …/assets/preview/73/adidas-samba__preview.webp»;
    - «Curva de 6 pares: • Talla 28: 6 pares»;
    - «Total: 6 pares · $336,60»;
    - el enlace a la ficha.
  - Al restar un par, el enlace pasa a 5 pares y $280,50.
  - **Zapatilla Aero (Wonderland):** tallas 21, 22 y 24 con 2 pares cada una, «Suela: PVC» y «Total: 6 pares · $198,00».
- 1.2: storefront 92 pruebas, `check-types` y `eslint`; `npm run spec:validate`.
- **No verificado:**
  - abrir el enlace en WhatsApp de un teléfono;
  - la vista previa de la imagen, que necesita la URL pública de producción.
- Producción sin desplegar.
