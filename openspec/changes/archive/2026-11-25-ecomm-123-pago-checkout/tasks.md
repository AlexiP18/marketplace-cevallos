## Implementation
- [x] 1.1 Medios de pago por taller (`acceptsTransfer` y `acceptsWallet`) y opciones del paso 3 sin métodos de Vendure.
- [x] 1.2 «Cada taller» solo con varios talleres: aviso, revisión, botón y aviso de 45 minutos.
- [x] 1.3 Revisión con el transportista, servicio, plazo y precio de cada taller (ECOMM-118).
- [x] 1.4 Paso 5, «Pago», con el medio elegido, WhatsApp por taller y recuperación de la reserva.
- [x] 1.5 Contador global, minimizable a un círculo con anillo de progreso.
- [x] 1.6 Pruebas, tipos, ESLint y compilación del servidor.
- [x] 1.7 Comprobación en el navegador.

## Evidence
- **Navegador** (tienda local, cliente de prueba `cliente.prueba122@calzarte.test`, un par de «Samba» de Taller Artesanal El Colibrí):
  - **Pasos:** Dirección, Envío, Medio, Revisión y Pago.
  - **«Medio de pago»:**
    - «Transferencia bancaria» habilitada;
    - «Billetera digital» y «PayPal» deshabilitadas con «No disponible: Taller Artesanal El Colibrí no recibe este medio de pago»;
    - sin «Standard Payment» ni el texto de «cada taller».
  - **Revisión:**
    - el envío muestra «Taller Artesanal El Colibrí · Servientrega · Encomienda nacional puerta a puerta · 1 día hábil · $2,50», el costo y el destino «Cevallos, Tungurahua»;
    - el pago dice «Transferencia bancaria · Pagas directamente a Taller Artesanal El Colibrí»;
    - el botón dice «Reservar y pagar a Taller Artesanal El Colibrí»;
    - el aviso de 45 minutos dice «Hacer efectivo el pago al taller».
  - **Paso «Pago»:** al reservar se abrió con solo el bloque de transferencia y el botón «Coordinar por WhatsApp» (`https://wa.me/593978745645?text=Hola%20Taller%20Artesanal%20El%20Colibr%C3%AD…`).
  - **Contador:**
    - minimizado, en la página de Wonderland mostró un círculo de 44:11 con anillo;
    - al abrirlo, «Ir a pagar» llevó a `/es/checkout`, que retomó el paso 5 con la transferencia y el plazo de la reserva (también sin el registro local).
- **Pruebas:**
  - tienda: 156 en verde, incluidas `tests/checkout/workshop-payment.test.mjs` (4) y `bank-transfer` (actualizada);
  - servidor: `test/workshop-payment-choice.test.cjs` (2) en verde, y el conjunto completo con las mismas dos fallas de entorno (`CORS_ORIGINS` y Redis).
- **Tipos y compilación:** `tsc` y ESLint de la tienda sin errores, y `npm run build -w server` correcta sobre ECOMM-118 actualizada con `main`.
- **Datos locales:** la reserva de prueba (pedido 7FJJYR6QS8RK3JLM) quedó pendiente y se libera sola al vencer.
