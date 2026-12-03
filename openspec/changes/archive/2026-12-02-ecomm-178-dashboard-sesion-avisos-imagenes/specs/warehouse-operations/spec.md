## ADDED Requirements

### Requirement: Modal de compra pagada al instante
Cuando el pago del pedido de un taller quede confirmado sin que lo apruebe el almacén en esa pestaña (por ejemplo, con PayPal), el dashboard del almacén SHALL abrir el modal de avisos de compra, con el aviso «Pago confirmado» y el medio de pago.

#### Scenario: Compra con PayPal
- **GIVEN** un almacenista con el dashboard abierto
- **WHEN** un comprador paga su parte con PayPal
- **THEN** en la siguiente consulta se abre el modal con «Pago confirmado · pedido X» y «Pagado con PayPal»
