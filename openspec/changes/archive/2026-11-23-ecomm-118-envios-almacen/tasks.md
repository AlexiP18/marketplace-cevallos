## Implementation
- [x] 1.1 Reglas puras: zonas, costo, peso, envío comunitario y reparto.
- [x] 1.2 Entidades, migraciones y lista base de Ecuador.
- [x] 1.3 Servicio, método «Envío por taller», API de tienda y de dashboard.
- [x] 1.4 Reparto del envío entre pedidos de taller, congelado al reservar.
- [x] 1.5 Dashboard: Envíos y Transportistas base.
- [x] 1.6 Envío comunitario, coordinación y Notificaciones con aviso en la campana.
- [x] 1.7 Checkout de la tienda por taller o comunitario.
- [x] 1.8 Pruebas, tipos, build e integraciones.

## Evidence
- **API local (cliente de prueba, Wonderland y GUSMAR):**
  - **Por taller a Quito:** zona Nacional, lista base como respaldo. Al reservar a Riobamba (zona Regional), Wonderland cobró $4,00 y GUSMAR $3,00 en sus pedidos, y la suma cuadra.
  - **Comunitario:** Quito, 1 + 1 kg → $5,50 repartidos 2,75 + 2,75. Quito, 2 + 1 kg → $6,90 repartidos 4,60 + 2,30, consolida Wonderland.
  - **Envío congelado:** tras reservar, un cambio de dirección no altera los montos, y cambiar el envío responde «Tu pedido ya está reservado».
  - **Validación:** elegir comunitario sin que todos los talleres lo tengan, o dejar un taller sin elegir, se rechaza con un mensaje claro.
- **Coordinación (API del dashboard en el canal de cada taller):**
  - GUSMAR escribe un mensaje y marca «entregué mis pares»; no puede despachar.
  - Wonderland ve 3 avisos sin leer, registra la guía «SRV-123456», y GUSMAR recibe «despachado».
- **Navegador:**
  - el checkout muestra «Envío comunitario: un solo envío» con transportistas sin repetir;
  - el dashboard muestra «Transportistas base» con su editor.
- **Pruebas:**
  - servidor: `test:shipping`, migraciones, arquitectura y `superadmin-dashboard-scope`;
  - integraciones `checkout-stock` y `marketplace` en verde, adaptadas a «Envío por taller»;
  - tienda: `npm test`.
- **Pendiente:** no se probó con una cuenta real de almacén en el navegador (la API se probó en el canal de cada taller).
