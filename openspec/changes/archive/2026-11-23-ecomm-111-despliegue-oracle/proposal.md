## Why
ECOMM-111: https://linear.app/joel-penaloza/issue/ECOMM-111

La máquina de boxd `cevallos-marketplace` se detuvo el 22/11/2026 por falta de crédito y la tienda quedó caída. El propietario decidió no migrar desde boxd: la producción pasa a una máquina de Oracle Cloud, y GitLab debe desplegar allí.

## What Changes
- **CI:** `deploy-production` deja de usar el CLI de boxd. `deploy/production/ci-deploy.sh` envía el commit por SSH, con una clave exclusiva en la variable protegida `DEPLOY_SSH_KEY`, y comprueba la identidad del servidor con `known_hosts`.
- **Carpeta:** `deploy/boxd` pasa a `deploy/production`.
- **`deploy.sh`:** admite el primer despliegue en una máquina nueva, sin release activo ni copia previa de imágenes. El enlace de `assets` y `private-jobs` se crea con `ln -sfnT`, así que reintentar el mismo release ya no falla.
- **Infraestructura en el repositorio:**
  - unidades systemd de los cuatro servicios;
  - nginx de entrada con HTTPS (certbot);
  - nginx interno solo en loopback, con la IP real del cliente.
- **Verificador:** mensajes y metadatos sin referencias a boxd. Las comprobaciones no cambian.
- **Documentación:** runbook de Oracle y referencias en `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, OpenSpec y la plantilla de MR.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `delivery-workflow`: el destino del despliegue y de la verificación del SHA es el servidor de producción en Oracle, no boxd.

## Impact
- **Datos:** la base y las imágenes iniciales se copiaron de desarrollo, por decisión del propietario. No hay migraciones nuevas.
- **Secretos:** fuera de Git. La configuración privada se generó en la máquina y la clave de despliegue está en GitLab.
- **API, dashboard, tienda y Workers:** sin cambios de código.

## Exclusions
- Copias de seguridad programadas en Oracle: quedan como pendiente en el runbook.
- Recuperación de los datos que había en boxd.
