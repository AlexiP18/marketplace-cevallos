## Why

El usuario proporcionó los cuatro SVG oficiales de CalzArte y solicitó integrarlos en la plataforma y usar la caja como icono del sitio. Los espacios de marca actuales usan texto e iconos genéricos.

[ECOMM-52](https://linear.app/joel-penaloza/issue/ECOMM-52/integrar-los-logos-oficiales-de-calzarte-y-el-icono-del-sitio).

## What Changes

- Logo horizontal en cabecera, marca tipográfica en el pie, vertical en el acceso administrativo y caja en espacios compactos.
- Iconos SVG/ICO y de pantalla de inicio derivados de la caja, sin recortar el símbolo.
- Legibilidad en claro/oscuro mediante superficies claras, conservando colores y proporciones originales.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `storefront-shopping`: identidad oficial e icono del sitio.
- `admin-platform`: logos oficiales en acceso, cabecera e icono del administrador.

## Impact

Recursos públicos de ambas aplicaciones, componentes de marca, metadatos y adaptador HTML de Vite. Cada aplicación conserva sus recursos estáticos de despliegue y no importa UI ajena. No se sustituyen logos particulares de los talleres ni se modifican permisos, productos, datos o configuración comercial. Se conserva el flujo de entrega GitLab/boxd y la evidencia en Linear.
