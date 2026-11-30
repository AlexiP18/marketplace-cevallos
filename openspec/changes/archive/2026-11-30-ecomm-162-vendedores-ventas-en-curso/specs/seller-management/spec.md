## ADDED Requirements

### Requirement: Taller con ventas en curso
Mientras un taller tenga una venta en curso (un pedido suyo que espera el pago, o pagado y sin despachar), el superadministrador no SHALL poder suspenderlo ni editar sus datos. El dashboard SHALL mostrar esas acciones bloqueadas, con cuántas ventas hay en curso, y el servidor SHALL rechazarlas. El propio taller SHALL seguir pudiendo editar sus datos.

#### Scenario: Comprador por pagar
- **GIVEN** Wonderland con un pedido que espera el pago
- **WHEN** el superadministrador abre Wonderland en Vendedores
- **THEN** «Suspender» y «Editar datos» están bloqueados, con el aviso «1 venta en curso», y la API rechaza la suspensión
