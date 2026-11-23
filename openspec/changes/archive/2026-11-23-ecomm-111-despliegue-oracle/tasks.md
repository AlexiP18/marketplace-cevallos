## Implementation
- [x] 1.1 Preparar la máquina de Oracle: paquetes, usuario `boxd`, PostgreSQL y Redis, configuración privada, servicios, nginx y HTTPS.
- [x] 1.2 Copiar la base y las imágenes de desarrollo.
- [x] 1.3 `deploy.sh` admite el primer despliegue; `ci-deploy.sh` y el job por SSH; clave en GitLab.
- [x] 1.4 Primer despliegue manual con el mismo `deploy.sh` y verificación pública.
- [x] 1.5 Documentación y pruebas del verificador.

El despliegue desde el pipeline de `main`, tras combinar el MR, se registra en Linear (ECOMM-111): archivar no lo prueba.

## Evidence
- **Primer despliegue** de `df28d3013e0adc15d0f916dbdff936695d85c28e` con `deploy.sh`: completado.
- **`verify-deployment.mjs`:** servicios activos, SHA coincidente, y tienda (`/es`), dashboard y Shop API con 200 por HTTPS en `marketplace-cevallos.com`.
- **Redirecciones:** HTTP redirige a HTTPS (301), y `www` también sirve la tienda.
- **`npm run test:deployment`:** 15 pruebas.
