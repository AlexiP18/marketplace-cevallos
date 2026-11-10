---
type: minor
areas:
  - catalog
  - cart
  - site
  - shopping
  - checkout
  - search
  - platform.vendure
---

## Intent

ECOMM-53 sustituye la portada por el catálogo Swiss Industrial Craft en /storefront/catalogo: compra B2C y curvas de seis/doce pares, búsqueda con URL compartible, stock real y carrito por taller. Conserva es/en/de y los SVG originales de CalzArte.

## Invariants

El servidor decide precio, disponibilidad, reserva, propietario y aprobación de pagos. Añadir al carrito no reserva: el TTL real empieza al confirmar cliente y envío mediante BullMQ. La talla por longitud es orientativa, sin equivalencias exactas ni certificaciones municipales inventadas. El comprobante del comprador queda pendiente de revisión; nunca liquida el pedido. Demo no escribe ni permite compras.

## Integration guidance

Instalar con npm ci: TanStack Query v5 administra consultas bajo PurchaseProvider, compuesto por ShoppingExperience. Las acciones de catalog son la entrada pública de datos; calzarteCatalog reutiliza el filtro footwear existente y añade taller antes de paginar. Desplegar servidor y tienda juntos. No usa el contrato GraphQL alternativo del pedido. Mantener el proveedor de compra para la cabecera y checkout. El mínimo táctil de 44 px pertenece a buttonVariants: debe sobrevivir a render props que sustituyen data-slot en menús, hojas y diálogos.

Fondo #FAF8F5, acento #A04018, superficies técnicas y tipografías Plus Jakarta Sans/Inter/JetBrains Mono. Audio sintético nativo sustituye los MP3, voluntario y apagado por defecto. En móvil la cabecera usa el símbolo compacto por debajo de 400 px para conservar controles de 44 px. El modo demo solo se activa con fallo de API en desarrollo, o CALZARTE_PREVIEW_DEMO=true junto con APP_ENV/VERCEL_ENV=preview. Producción nunca inventa stock. VENDURE_SHOP_API_URL tiene precedencia; el fallback solicitado es localhost:3001/shop-api, aunque el entorno local existente usa API3000 y tienda3001.

## Verification

Ejecutar pruebas de catálogo/modelo, traducciones y límites de arquitectura; pruebas de comprobantes y consultas de catálogo en base aislada; lint, tipos, upgrade:validate, OpenSpec y build completo. Revisar filtros/URL/historial, curvas y stock cero, drawer/teclado, vista previa de comprobante, móvil/escritorio, temas e idiomas. Verificar producción con SHA y deployment.json del pipeline. La audición, cámara, háptica y ajuste físico del calzado requieren equipo real y tablas del taller.
