## Why

El usuario solicita integrar y desplegar juntos la tienda (ECOMM-48, MR !4) y la administración (ECOMM-49, MR !5) mediante OpenSpec, GitLab, Linear y boxd. El dashboard ya estaba implementado en los commits 654502e y 7b88d86. Este registro es retrospectivo de esa implementación y previo a la entrega conjunta; no se presenta como una propuesta anterior al código.

## What Changes

- Reunir el MR !5 en la rama del MR !4 para entregar una versión conjunta desde main.
- Registrar compilación y regresiones del dashboard integrado, con sus límites conocidos.
- Enlazar los requisitos ya existentes, los MRs y la evidencia de despliegue conservada en GitLab y Linear.
- Conservar datos y configuración privada de boxd fuera de los releases.

## Capabilities

### New Capabilities
Ninguna.

### Modified Capabilities
Ninguna en este registro de integración. El MR !5 ya actualiza admin-platform con la identidad visual y conserva la navegación por rol. La tienda se encuentra especificada y archivada en ecomm-48-footwear-marketplace. Se usa skip_specs porque no se introduce comportamiento adicional al preparar la entrega.

## Impact

Documentación OpenSpec y trazabilidad de ECOMM-49: https://linear.app/joel-penaloza/issue/ECOMM-49/renovar-el-dashboard-y-corregir-la-carga-del-contexto-de-alertas. Se reutilizan el pipeline protegido de main y deploy/boxd/README.md. La fusión o este archivo no acreditan por sí mismos producción; se exige deployment.json, SHA activo y comprobaciones HTTPS antes de cerrar la entrega en Linear.
