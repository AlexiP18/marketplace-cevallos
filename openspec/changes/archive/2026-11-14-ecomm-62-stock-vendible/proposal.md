## Why
ECOMM-62: https://linear.app/joel-penaloza/issue/ECOMM-62

La tienda solo vende pares ubicados en una percha activa del taller, pero el ajuste de stock nativo de Vendure solo se bloquea cuando el taller ya tiene perchas. Un taller sin perchas puede cargar stock desde el detalle de la variante: queda en la ubicación por defecto, nunca se vende y aparece como agotado sin aviso. En local y en producción, de 13 variantes publicadas solo 1 se puede vender (130 pares sin ubicar).

## What Changes
- El ajuste nativo de stock se rechaza para toda variante que pertenezca a un taller, tenga o no perchas, con un mensaje que lleva a Bodega → Recepción y perchas.
- La matriz de variantes muestra el stock en percha (se vende) y el stock sin ubicar (no se vende) por separado.
- Bodega avisa del stock sin ubicar y, si el taller no tiene perchas, pide crear la primera antes de recibir o ubicar.
- Datos locales de desarrollo: se crea la percha P-A01 de Taller Artesanal y se ubica el stock pendiente con «Ubicar», que queda en el kardex. Producción no se modifica en este cambio.

## Capabilities
### New Capabilities
Ninguna.
### Modified Capabilities
- `warehouse-operations`: ubicación del stock anterior y bloqueo del ajuste nativo para todo taller.

## Impact
`warehouse` (suscriptor de movimientos, dashboard de Bodega) y `footwear-catalog` (matriz de variantes). Sin migraciones ni cambios de contrato GraphQL. Un taller sin perchas ya no puede cargar stock desde el editor nativo: debe crear una percha y recibir en Bodega.
