## Datos del panel
- **Código del pedido:** `activeOrder.code`, el del pedido principal que el cliente ve en su correo y en «Mis pedidos».
- **Plazo:** el `expiresAt` del resultado de la reserva (`marketplaceCheckoutJob`), que ya existe. Se pide aparte, para que un trabajo ya eliminado no rompa las instrucciones; entonces el paso dice «Adjunta el comprobante» sin fecha. Se muestra en formato de 24 horas, como en los correos, y en la zona horaria del navegador.
- **Instituciones:** una consulta pública con solo los nombres activos (sin RUC ni tipo).
  - El catálogo de origen trae espacios de relleno dentro de algunos nombres, así que se normalizan y se quitan los repetidos.
  - La lista es un `datalist`: sugiere sin obligar, porque una cooperativa nueva puede no estar todavía.

## Copiar
- `CopyButton` usa el portapapeles del navegador y anuncia «Copiado» con `aria-live`.
- El importe se copia como número con punto decimal (`71.50`), que aceptan las apps bancarias; en pantalla se muestra con el formato del idioma.

## Lo que no cambia
- El envío y la revisión del comprobante (ECOMM-53/60).
- La validación del importe en el servidor.
- El orden de PayPal y billeteras dentro del panel.

## Fuera de alcance
El aviso de hidratación del acordeón del checkout (`AccordionContent`), que ya existía, sigue en la herramienta de desarrollo de Next.js.
