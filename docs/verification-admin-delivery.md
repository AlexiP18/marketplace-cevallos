# Preparación de la entrega conjunta — ECOMM-48 y ECOMM-49

El usuario confirmó entregar tienda y administrador. El MR !5 se fusionó en la rama del MR !4 con 06cb173, reuniendo la tienda f83fb24 y los cambios de administración 654502e/7b88d86. Se conserva la historia de los MRs encadenados. La rama local del usuario no se cambia.

## OpenSpec

La tienda está archivada en ecomm-48-footwear-marketplace y la administración ya actualiza admin-platform. El registro ecomm-49-dashboard-integration documenta retrospectivamente el dashboard existente y prepara su entrega, con skip_specs: true porque no añade comportamiento. No pretende haber precedido a la implementación.

## Comprobaciones locales de la versión conjunta

- `npm run build -w server`: pruebas de arquitectura y entrada correctas, dashboard Vite compilado, servidor y Worker compilados.
- `node --test apps/server/test/superadmin-dashboard-scope.test.cjs`: 2 pruebas correctas.
- `npm run test:deployment`: 10 pruebas correctas.
- La tienda conserva la validación previa de 30 pruebas, tipos, lint y build de producción; el MR conjunto vuelve a comprobar tipos y OpenSpec en CI.

Se mantienen los límites descritos en dashboard-visual-design.md: chequeo independiente general de tipos del dashboard con errores anteriores, cuenta de almacén y móvil autenticado sin nueva certificación. La compilación no se presenta como validación integral de todos los roles. No se realizan cobros, ajustes de stock ni pruebas de carga.

## Producción

Antes de la entrega se comprobó que cevallos-marketplace (NYC) tenía activos los cuatro servicios y el SHA efd27757525a9bdbf08b48489419c9b102848a37. Se solicitó una copia de máquina bkp_4154fbaeab8e42d183b9ec08338b6e6e. El script de despliegue conserva un dump SQL antes de activar.

La copia solicitada, este documento y un MR fusionado no prueban la entrega. La evidencia final debe conservarse en GitLab (`deployment.json`) y ECOMM-48/49 con pipeline/job, SHA activo, HTTPS y estado de servicios. Se reutiliza el pipeline protegido de main; no se copian secretos ni datos de ejecución a Git.
