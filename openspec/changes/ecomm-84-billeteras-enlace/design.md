## Datos
- `digitalWallets` es `simple-json`: las entradas nuevas son `{wallet, qrAssetId|null, paymentUrl|null}`. Las anteriores solo tienen `qrAssetId` y se leen igual.
- `walletsView`:
  - devuelve cada billetera con su QR (si el asset existe) y su enlace (si sigue siendo válido);
  - omite la que no tiene ninguno, por ejemplo si se borró el QR y no hay enlace.

## Enlace de pago
- `safePaymentUrl` acepta solo URLs `https` con dominio, sin usuario ni contraseña y de hasta 500 caracteres.
  - No se limita a dominios de DeUna o Peigo: sus enlaces de cobro pueden cambiar de dominio, y el taller ya está aprobado por el superadministrador.
  - Para que el comprador sepa a dónde va, la tienda muestra el dominio bajo el botón.
- Se rechazan los esquemas propios de la app (`deuna://`): solo se usan enlaces `https`, que en el celular abren la app si está instalada.
- La validación existe en el servidor (autoridad), en el dashboard (aviso antes de enviar, con el mismo módulo puro) y otra vez en la tienda (`safeHttpsUrl`) antes de pintar el enlace.

## Pantallas
- **Dashboard:** un `fieldset` por billetera con el selector de QR, el campo del enlace (`type="url"`, con su error) y «Probar enlace (dominio)» cuando es válido.
- **Checkout:**
  - cada billetera es una columna con el QR opcional, el nombre y el botón «Pagar con …» (`target="_blank"`, `rel="noopener noreferrer"`), con «Abre dominio. Después adjunta el comprobante.»;
  - los textos de ayuda mencionan «billetera digital (QR o enlace)».
