## Why
ECOMM-71: https://linear.app/joel-penaloza/issue/ECOMM-71

`deploy.sh` compilaba la tienda antes de activar la API nueva. El prerenderizado de la tienda consulta la Shop API pública, que en ese momento todavía es la versión anterior. Con la cadena ECOMM-56…70, el build contra la Shop API de producción (`a8fae06`) falla en `/es/workshops` con HTTP 400. El despliegue se cancelaría sin cambiar producción, pero esa versión no podría entregarse.

## What Changes
- `deploy.sh` compila el servidor, guarda el dump, activa el release y arranca la API (con sus migraciones) y reinicia los Workers. Recién entonces compila la tienda contra la API nueva y la reinicia.
- Si el build de la tienda falla, se aplica el rollback de código existente; las migraciones no se revierten, igual que antes.
- Prueba del orden (`deploy/boxd/deploy-order.test.mjs`) dentro de `test:deployment`, y runbook actualizado.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `delivery-workflow`: la tienda se compila contra la API de la misma versión.

## Impact
- `deploy/boxd/deploy.sh`, `deploy/boxd/README.md`, `deploy/boxd/deploy-order.test.mjs` y `package.json` (`test:deployment`).
- Mientras compila, unos minutos, la tienda anterior sigue sirviendo y habla con la API nueva.
