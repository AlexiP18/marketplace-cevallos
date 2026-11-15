## Implementation
- [x] 1.1 Reordenar `deploy.sh`: compilar la tienda después de activar la API nueva y reiniciar los Workers.
- [x] 1.2 Prueba del orden en `test:deployment` y runbook actualizado.
- [x] 1.3 Reproducir el fallo con el orden anterior.
- [x] 1.4 Publicar MR y registrar evidencia en ECOMM-71.

## Evidence
- 1.1–1.2:
  - `bash -n deploy/boxd/deploy.sh`;
  - `npm run test:deployment`: 13 pruebas, incluidas las 3 de `deploy-order.test.mjs`.
- 1.3: `VENDURE_SHOP_API_URL=https://cevallos-marketplace.nyc.boxd.sh/shop-api npm run build -w storefront` desde la cadena ECOMM-70 falla con `Export encountered an error on /[locale]/workshops/page` (HTTP 400). Con la API local de la misma versión, el build genera 91 páginas.
- Pendiente de comprobar en el job real de producción.
- 1.4: MR !24 (https://gitlab.com/developer_joelpp/marketplace-cevallos/-/merge_requests/24) y evidencia registrada en Linear. Archivar no equivale a desplegar: la entrega se comprueba en el job de producción.
