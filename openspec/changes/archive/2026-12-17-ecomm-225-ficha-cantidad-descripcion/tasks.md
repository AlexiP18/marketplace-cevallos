## 1. Shop API

- [x] 1.1 `ProductVariant.saleableQuantity` en `footwear-catalog`, de 0 a 99

## 2. Ficha del producto

- [x] 2.1 Consulta en vivo con `saleableQuantity` y regla de cantidad en `order-quantity.ts`
- [x] 2.2 Contador con tope, aviso de pocos pares y botón bloqueado con todo en el carrito
- [x] 2.3 Aviso del agregado parcial y mensaje de agotado sin culpar a otro comprador
- [x] 2.4 Descripción con altura máxima y desplazamiento propio

## 3. Verificación

- [x] 3.1 `tests/products/order-quantity-ecomm225.test.mjs`, ajuste de `keep-shopping`, tipos, ESLint y `upgrade:validate`
- [x] 3.2 Navegador sobre una copia de la base: combinación con un par, carrito y descripción larga
