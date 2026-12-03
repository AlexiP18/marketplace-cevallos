## Why
ECOMM-152: https://linear.app/joel-penaloza/issue/ECOMM-152

- El marketplace no tenía cómo llevar la reputación de los talleres ni de los clientes.
- Un taller con reclamos confirmados o un cliente que reserva y no paga no tenían ninguna consecuencia.
- El GAD Cevallos necesita la última palabra para devolver el acceso.

## What Changes
- **Plugin nuevo `reputation`:**
  - tabla `marketplace_reputation_strike` (migración `1791779700000`);
  - un índice único para un solo strike vigente por pedido;
  - el máximo es 3 strikes.
- **Talleres:**
  - el GAD Cevallos (superadministrador) registra los strikes, con un motivo de la lista y una descripción;
  - con el tercero el taller pasa al estado nuevo `BLOCKED` (`SellerProfileService.blockForStrikes`):
    - se cierran sus sesiones;
    - no entra al panel, con un mensaje que lo envía al GAD Cevallos;
    - su tienda deja de mostrarse;
    - recibe el correo `seller-blocked`;
  - «Restituir acceso» resuelve los strikes y lo reactiva (`restoreFromBlock`);
  - «Aprobar» ya no reactiva un taller bloqueado.
- **Clientes:**
  - cada taller registra strikes al cliente de un pedido suyo, uno por pedido, de uno o varios talleres;
  - con el tercero se cierran sus sesiones y la estrategia `native` de la Shop API devuelve `CUSTOMER_BLOCKED`;
  - la tienda le dice que se acerque al GAD Cevallos;
  - el paso a `ArrangingPayment` también se rechaza.
- **Anular y restituir:**
  - el taller retira un strike suyo y el GAD Cevallos anula cualquiera, mientras el destinatario no esté bloqueado;
  - con el destinatario bloqueado, solo «Restituir acceso».
- **Dashboard:** Multivendedor → Reputación.
  - **GAD Cevallos:** pestañas Talleres y Clientes, con el medidor de strikes, el historial y las acciones.
  - **Taller:** su reputación y «Strikes a clientes», buscando el pedido por código.
  - **Vendedores:** muestra «Bloqueado (3 strikes)» y enlaza a Reputación.
- **Tienda:** Mi cuenta → Reputación, con el medidor, el estado y el historial (taller, pedido y motivo).

## Impact
- **Esquema:**
  - una tabla nueva;
  - el estado `BLOCKED` en `SellerProfileStatus` (una columna `varchar`, sin migración de datos).
- **Contratos:**
  - el enum `SellerProfileStatus` de la API gana `BLOCKED`;
  - la Shop API reemplaza la estrategia `native` por una que también mira la reputación.
