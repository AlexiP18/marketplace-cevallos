## Why
ECOMM-156: https://linear.app/joel-penaloza/issue/ECOMM-156

- El resumen del checkout mezclaba los pares de todos los talleres.
- El envío comunitario solo existía si todos los talleres lo tenían; si uno no lo tenía, cada taller pagaba su envío.
- No se avisaba por qué el envío iba separado.
- La entrega propia no se ofrecía en el envío comunitario.
- El medio de pago era uno para todos: solo se ofrecía lo que aceptaban todos los talleres.

## What Changes
- **Resumen del pedido:** los pares se agrupan por taller (`linesByWorkshop`), con una línea separadora y el nombre del taller, que enlaza a su página. `marketplaceWorkshop` incluye `slug`.
- **Envío mixto** (`MarketplaceShippingService`):
  - los talleres con envío comunitario (dos o más, `communityChannelIds`) van en un solo envío y los demás por separado;
  - modos `PER_WORKSHOP`, `COMMUNITY` y `MIXED`;
  - `groups[].inCommunity` y `community.channelIds`;
  - el costo comunitario se reparte solo entre el grupo;
  - el envío comunitario registrado lleva solo sus talleres y su costo;
  - `LockedShipping.communityChannels`; los pedidos anteriores siguen siendo todo comunitario.
- **Entrega propia en el envío comunitario:** se ofrece solo si todos los talleres del grupo la ofrecen y su cobertura llega a la dirección. La hace el taller con más peso, al costo de su cobertura, sin turno de la rotación.
- **Paso 2:**
  - un aviso por cada taller sin envío comunitario (y si solo uno lo tiene);
  - una tarjeta del grupo y una por cada taller separado;
  - el costo de cada parte con su transportista, y el total.
- **Paso 3:**
  - un bloque por taller con sus medios (`workshopKinds`, `resolvedWorkshopKinds`); si ofrece uno solo, queda elegido;
  - el medio de cada taller se guarda con la reserva;
  - el paso 5 muestra el de cada taller.

## Impact
- **Contratos:**
  - campos nuevos en la cotización de envío;
  - `MarketplaceShippingInput` no cambia, pero el grupo comunitario y los separados van en la misma lista de `choices`.
- **Esquema:** sin cambios.
