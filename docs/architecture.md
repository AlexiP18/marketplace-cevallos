# Arquitectura modular y mantenibilidad — RNF-08

Esta guía aplica al backend Vendure, al dashboard, al storefront Next.js y al Worker. Define cómo evolucionar el sistema; no certifica que todo el código existente ya cumpla el requisito. El contrato verificable está en [OpenSpec](../openspec/specs/modular-architecture/spec.md).

## Propiedad de los dominios

El proyecto conserva un monorepo y un backend modular. Un módulo independiente tiene una responsabilidad y contratos definidos; no necesita un proceso, contenedor o base de datos propios.

| Módulo actual | Responsabilidad |
|---|---|
| `multivendor` | Vendedores, canales, usuarios y roles del almacén, instituciones financieras y perfiles personales. |
| `footwear-catalog` | Campos y validaciones de calzado, editores del catálogo, SKU y publicación según el estado del vendedor. |
| `labeling` | Plantillas, diseño compartido, identidades de etiquetas y ejecución de PDF en el Worker. |
| `warehouse` | Perchas, movimientos físicos, kardex, alistamiento, comprobantes y despacho. |
| `marketplace` | Coordinación de reservas, subórdenes, vencimientos y cola/descarga privada de archivos. |
| `statistics` | Consultas estadísticas y ejecución de Excel según el alcance autorizado. |
| `security` | Sesiones, JWT y protección del transporte de las API. |
| `reviews` | Reseñas y calificaciones de productos y talleres: compra acreditada, una reseña por cliente, respuesta del taller y moderación (ECOMM-78). |
| `support` | Ayuda y soporte (ECOMM-85): preguntas frecuentes de compradores y talleres, y contactos de soporte técnico. Lectura pública en la tienda y para administradores en el dashboard; solo el superadministrador modifica. |
| `payments` | Adaptador de PayPal (creación, captura y verificación de importe, moneda y referencia del pedido) y cifrado de credenciales de pago. La cuenta PayPal de cada taller y su cobro pertenecen a `marketplace`, las billeteras digitales (QR y enlace de pago, ECOMM-84) a `multivendor` y los comprobantes a `warehouse`. |
| Storefront | Funcionalidades de compra organizadas en `features`, con transporte e infraestructura en `platform`. |

Las dependencias del negocio son explícitas: bodega consulta las emisiones de etiquetas y marketplace coordina catálogo, pedidos e inventario. Independencia no significa ausencia de integración, sino poder cambiar la implementación interna sin obligar a modificar consumidores que usan el mismo contrato.

## Separación de responsabilidades

| Capa | Responsabilidad | Límite |
|---|---|---|
| API: resolvers/controladores | Interpretar entradas, exigir autorización, invocar casos de uso y representar respuestas. | No implementar cálculos de precio, movimientos de stock ni SQL de negocio. |
| Servicios del dominio | Reglas de negocio, validación autoritativa, coordinación y límites transaccionales. | No depender de React, navegación, componentes o estado del navegador. |
| Entidades y migraciones | Relaciones, tipos persistentes, claves, restricciones y evolución compatible del esquema. | No contener decisiones de presentación. |
| Acceso a datos | Servicios nativos de Vendure y consultas/repositorios mediante `TransactionalConnection`. | Conservar `RequestContext`, aislamiento de canal y transacciones. |
| Dashboard y storefront | Formularios, interacción, validaciones de ayuda y vistas previas. | No decidir el saldo, autorización, precio cobrado o identidad definitiva aceptados por el servidor. |
| Worker | Recibir un trabajo, restaurar su contexto y ejecutar el servicio correspondiente. | No duplicar reglas existentes ni omitir validaciones por tratarse de un proceso interno. |

No es obligatorio crear una clase repositorio por entidad ni interfaces para cada servicio. Una consulta propia puede vivir en el servicio de su dominio; se extrae cuando hay una necesidad real de reutilización, complejidad o sustitución.

## Integración y configuración

- El archivo de registro de un plugin declara entidades, proveedores, API, dependencias y configuración. Las reglas de negocio pertenecen a servicios o funciones del dominio.
- Las variables de entorno se leen en `vendure-config.ts` y se pasan mediante `Plugin.init()`. Los servicios reciben opciones por un token de inyección; no importan su clase de registro para consultar opciones estáticas.
- Entre dominios se usan servicios exportados, contratos pequeños o eventos existentes. No se introduce un evento cuando una llamada transaccional directa es necesaria para mantener la integridad.
- Una operación de escritura usa el servicio propietario de las invariantes. El SQL de reportes que cruza dominios es una excepción explícita de lectura: debe tener alcance por canal, no tomar bloqueos de escritura y contar con validación de aislamiento.
- Los bloqueos compartidos de inventario, estados de pedido y formatos de mensajes son contratos: modificarlos exige revisar todos sus productores y consumidores.
- Las colas tienen datos serializables y estables, contexto de canal validado y comportamiento definido ante reintentos. No se envían instancias de componentes ni conexiones a base de datos.
- El código compartido de representación o cálculo no importa servicios Nest, credenciales ni persistencia. Las funciones específicas de navegador o Node se mantienen en su adaptador y no se ejecutan en la plataforma equivocada.
- El storefront conserva sus [límites ya documentados](../apps/storefront/docs/architecture.md): rutas delgadas, funcionalidades propietarias y acceso a otras funcionalidades mediante módulos públicos, no sus componentes internos.

## Comprobación de cada cambio

1. Identificar el dominio propietario y buscar las llamadas, operaciones GraphQL, trabajos y contratos afectados.
2. Mantener en el servidor las reglas que protegen dinero, permisos, identidad y existencias, aunque la interfaz también valide o calcule una vista previa.
3. Si cambia persistencia, añadir una migración compatible y verificar el efecto sobre datos e historial existentes. Si cambia un contrato, actualizar sus consumidores y documentar la compatibilidad.
4. Probar la regla modificada de forma aislada y las integraciones afectadas. Para canales, stock y pagos, incluir rechazo de operaciones no autorizadas y concurrencia cuando corresponda.
5. Ejecutar los controles del paquete afectado. Un cambio backend requiere el build y pruebas específicas; una modificación del storefront sigue además su guía de contribución. Un cambio solo documental no requiere compilar aplicaciones.
6. Registrar cualquier limitación comprobada, el motivo y cuándo resolverla; no atribuir cumplimiento completo a una reorganización de carpetas o a una compilación exitosa.

## Separación aplicada

- La administración y sus extensiones comparten la entrada compilada del SDK para conservar la identidad de los contextos de React. El adaptador en `vite.config.mts` conserva el orden de CSS base, CSS fuente con personalización y JavaScript compilado, y restaura la base configurada en el chunk main precompilado. Depende de la entrada HTML y las rutas del SDK Vendure 3.7.3; `test:dashboard` verifica ese contrato antes del build. Las condiciones de actualización y la comprobación autenticada se documentan en [diseño del dashboard](dashboard-visual-design.md).

- `FootwearCatalogPlugin` registra los campos personalizados y sus validaciones sin concentrarlos en `vendure-config.ts`. Sus editores y suscriptores de SKU pertenecen al mismo dominio. Se conservan nombres de campos, componentes, tablas y restricciones existentes; esta separación no requiere una migración.
- Los filtros del catálogo usan `CatalogAttribute` y un adaptador de `SearchStrategy`. La migración de `footwear_catalog_attribute` administra su proyección de lectura y sus disparadores SQL, sin convertirla en otra fuente editable de atributos. Los disparadores conservan sincronización y rollback con las entidades nativas; el GIN cubre contención JSONB. Las consultas cruzan índice de búsqueda, producto, variante y pertenencia al canal únicamente en lectura. El adaptador depende de los auxiliares de la versión instalada de DefaultSearchPlugin: una actualización de Vendure requiere repetir la integración de filtros y planes.
- Una búsqueda filtrada reúne página, total, facetas y colecciones en una consulta con CTE. `RequestContextCacheService` conserva ese resultado para el mismo objeto de entrada y contexto de petición; no existe caché de catálogo entre peticiones ni entre canales. Las entradas diferentes o modificadas utilizan claves diferentes. Esto evita repetir cuatro veces el mismo recorrido GIN y sus uniones.
- `SellerProfileService` publica `SellerProfileStatusChangedEvent`. El catálogo lo procesa con un manejador bloqueante y conserva el contexto transaccional al suspender o restaurar la publicación. Multivendedor no importa marketplace ni el servicio de publicación.
- `MarketplaceFileService` conserva cola, reintentos, propiedad del trabajo y descarga privada. Delega PDF a `LabelPdfService` exportado por etiquetas y Excel a `StatisticsExportService` exportado por estadísticas. Se conservan mensajes de BullMQ, rutas y formato de archivos existentes.
- Reservas, archivos, etiquetas, estadísticas y JWT reciben opciones mediante tokens de inyección. Las clases de registro solo suministran esas opciones; los servicios pueden importarse y probarse sin depender de ellas. JWT separa firma/sesión de middleware HTTP y adaptación GraphQL, con estado de ejecución por instancia.
- Los resolvers delegan acceso persistente y reglas a servicios. La auditoría de movimientos se registra en `WarehouseStockSubscriber`, dejando el plugin de bodega a cargo del registro y configuración.
- `CheckoutStockService` valida sesión, canal y carrito y persiste retenciones de checkout. Usa `WarehouseReservation`, exportado por Bodega, para asignar, transferir y liberar pares bajo los bloqueos compartidos del inventario. Las consultas por lote cruzan órdenes, variantes, canales y vendedores para validar su propiedad; solo Bodega modifica saldos y asientos. El lote conserva el actor de cada solicitud aunque comparta transacción.
- `ReservationService` coordina admisión FIFO y preparación nativa en colas distintas. Confirma únicamente stock ya comprometido, mantiene bloqueado el carrito mientras se preparan precios/subórdenes y conserva el vencimiento original. La retención PostgreSQL permite reconstruir trabajos interrumpidos. Los perfiles `admission` y `general` aíslan sus procesos sin duplicar reglas de negocio; el modo `all` conserva el inicio de desarrollo.
- La API agrupa el ingreso por turno con `FlowProducer.addBulk`: son nodos sin dependencias que se publican con MULTI/EXEC en la misma cola. Se evita que el consumidor vea solo una parte del lote; se conserva el orden y se suscribe antes de encolar. El contexto del trabajo excluye HTTP y sus identificadores son cadenas opacas, ajenas al codificador de entidades. La decisión comprometida se almacena y comunica con el progreso JSON nativo de BullMQ; el lector admite también el formato anterior en `data.stockDecision`. La programación posterior de preparación y TTL tiene una cadena independiente, esperada al cerrar el Worker y recuperable mediante la retención PostgreSQL.
- Las extensiones del dashboard no importan la interfaz de otro dominio. El código de presentación usado por varias extensiones (`file-jobs`, `permissions`, `statistics-report-pdf`) vive en `plugins/shared/dashboard` y no depende del backend; `test:architecture` rechaza una importación directa entre `dashboard` de dominios distintos.
- Las categorías de la tienda (ECOMM-80) usan `footwear-category-filter`: Género, Tipo y Estilo del producto, sin facetas. `FootwearCategorySyncService` encola `apply-collection-filters` al arrancar el servidor para esas colecciones; Vendure las recalcula además ante cada `ProductEvent` o `ProductVariantEvent`. `CatalogAttribute.filterValues` acota los valores por pertenencia a la colección (`collection_product_variants_product_variant`, `collection_translation`, `collection_channels_channel`) o por taller (`channel` y `seller_profile` activo de Multivendor), solo en lectura y dentro del canal de la petición. Si cambian los campos `genero`, `tipo` o `estilo` del producto, hay que revisar `footwear-categories.ts`, la migración `1791777300000-footwear-categories` y `test/footwear-categories.test.cjs`.
- Los esquemas GraphQL de `footwear-catalog` residen en `api/footwear-catalog.graphql.ts`. `calzarteCatalog` devuelve el tipo `CalzarteCatalog` en lugar de un escalar `JSON`; su único consumidor es `apps/storefront/src/features/catalog/data.ts`, que selecciona los campos explícitamente. La API y la tienda se publican juntas: una tienda anterior que consulte `calzarteCatalog` sin selección de campos es rechazada por el esquema nuevo. `test:catalog-contract` lo comprueba contra una copia temporal de la base.
- Las operaciones de `warehouse` y de usuarios del almacén declaran en el resolver el permiso de cada rol (`ManageWarehouseDispatch`, `ReadOrder`, `ReadProduct`, `UpdateSeller`) como defensa en profundidad; `WarehouseService.actor()` y `WarehouseUserService.managerProfile()` siguen siendo la autoridad por rol y canal.
- `ScopedChannelSellerResolver` (multivendedor) sustituye las consultas `channels`, `channel`, `sellers` y `seller` del núcleo de Vendure, con su mismo nombre y permisos. Fuera del superadministrador, las limita a los canales de la sesión y a sus vendedores (ECOMM-67). Depende de la firma de esas consultas en Vendure 3.7.3: al actualizar Vendure, hay que comparar el esquema y repetir `test/scoped-channel-seller.test.cjs`.
- La tabla de tallas del taller (ECOMM-73) se valida en `multivendor/size-chart.ts`, un módulo puro compartido por `WorkshopSizeChartService` y el dashboard; está incluido en `tsconfig.dashboard.json` igual que `workshop-theme.ts`. El servicio lee las opciones `calzado-talla-*` de los productos del canal desde las tablas nativas de Vendure, solo para sugerir números. La tienda recibe las tablas con `productSizeCharts` en lote y calcula la recomendación en `features/products/size-guide.ts`.
- La página del taller (ECOMM-68) valida y resuelve su tema en `multivendor/workshop-theme.ts`, un módulo puro que usan `WorkshopStorefrontService` (la autoridad) y la vista previa del dashboard del mismo dominio. La tienda no importa ese módulo: recibe el CSS y los colores ya resueltos por la Shop API y los vuelve a validar en `features/seller/workshops/theme.ts` antes de usarlos en `style`.
- `MarketplacePlugin` agrega `Customer.identificacion` y `OrderLine.curvaMayorista` (ECOMM-82). `WholesalePurchaseService` usa los servicios nativos `CustomerService`, `ActiveOrderService` y `OrderService` para agregar curvas mayoristas, y `reserveMarketplaceCheckout` exige la identificación antes de encolar la reserva. La validación de cédula y RUC vive en `plugins/shared/ecuador-id.ts` y en `apps/storefront/src/lib/ecuador-id.ts`, comparadas por una prueba de la tienda. El registro de vendedores conserva su propio validador de RUC.
- Los PDF del dashboard (informes de Estadísticas y nota de entrega de Bodega) usan componentes de pdfcn copiados en `shared/dashboard/pdf/pdfcn` (licencia MIT) sobre Forme 0.25.0, y se generan en el navegador con `shared/dashboard/pdf/render-pdf.ts`. El WASM de Forme se carga solo al generar un PDF. Las etiquetas siguen con PDFKit en el worker (`LabelPdfService`). Al actualizar Forme, hay que revisar los componentes copiados de pdfcn y `test/pdf-documents.test.cjs` (ECOMM-86).
- `ReviewsPlugin` (ECOMM-78) importa `MultivendorPlugin` y resuelve el taller con su `SellerProfileService` exportado: `findActiveOwnerOfProduct`, `findActiveBySlug` y `findByChannel`. Sus consultas SQL leen, sin escribir, `order`, `order_line` y `product_variant` para acreditar la compra (pedidos que no son `Aggregate`, en estados pagado, enviado o entregado), y `customer`, `seller_profile` y `product_translation` para el autor, el taller y el nombre del producto. Las listas públicas filtran por el producto o el perfil del taller, sin depender del canal de la petición; el dashboard filtra por el perfil del canal activo, salvo para el superadministrador. Si cambia el criterio de pedido pagado de Marketplace o el dueño de un producto, hay que revisar `hasPurchased` y `test/reviews.test.cjs`.

Las lecturas entre dominios son deliberadas: publicación consulta el estado del vendedor; etiquetas resuelve su logo mediante un producto autorizado en el canal; estadísticas cruza pedidos, canales y stock dentro de una transacción de solo lectura con cursor. Estas consultas no escriben las entidades ajenas ni reemplazan sus servicios de negocio.

## Controles automáticos y límites

`npm run test:architecture --workspace=apps/server` verifica importaciones relativas sin ciclos, ausencia de lecturas de estado estático del registro desde servicios, resolvers sin repositorios/SQL y separación entre backend, código compartido y componentes privados del dashboard. El build del backend ejecuta ese control antes de compilar dashboard, servidor y Worker.

Las pruebas de servicios y las integraciones `marketplace.integration.ts` y `security-session.integration.ts` verifican además reservas concurrentes, vencimiento, subórdenes, archivos, publicación del catálogo y sesiones JWT. Las pruebas que modifican inventario se ejecutan en una copia temporal de PostgreSQL y con un prefijo Redis aislado.

Los controles estáticos cubren importaciones explícitas de los plugins personalizados; no demuestran ausencia de todo acoplamiento semántico ni sustituyen las pruebas de integración. Se mantienen los límites operativos existentes documentados en [MARKETPLACE.md](../deploy/MARKETPLACE.md), incluido el máximo de filas de Excel y la integración con el divisor de pedidos de la versión instalada de Vendure. Una nueva actualización de esos contratos exige revisar sus consumidores.

## Catálogo público y comprobantes del comprador (ECOMM-53)

`FootwearCatalog.PublicCatalogService` proyecta el catálogo publicado mediante el filtro JSONB existente. Sus joins de solo lectura consultan `seller_profile` activo, asignaciones de variante al canal de la petición y a un único taller, y perchas activas de ese propietario. El precio procede del índice de Vendure y la disponibilidad de `ProductVariantService`; las escrituras de reserva siguen en Marketplace/Warehouse. El filtro de taller se ejecuta antes de paginar. No expone Admin API, claves privadas ni permisos administrativos.

`MarketplaceLineWorkshopResolver` delega la lectura pública del taller de una línea ya autorizada a `ReservationService.workshopForLine`. El adaptador Shop de comprobantes valida la reserva propia mediante `ReservationService.forOrder` y llama al servicio exportado de Warehouse. `saveCustomerProof` bloquea el pedido y sus subórdenes, comprueba sesión, canal, estado, caducidad, modalidad y archivo/importe antes de registrar un comprobante pendiente. Comparte el validador de formato con la carga administrativa; la aprobación continúa exclusivamente en el flujo administrativo de bodega.

En la tienda, `features/catalog` contiene contratos de presentación, datos SSR, acciones y componentes. Checkout usa sus módulos públicos de comprobante y borrador; el proveedor se compone en `ShoppingExperience`. No comparte servicios Nest ni persistencia con el navegador. Cada funcionalidad conserva su propio namespace de traducciones.

El filtro público `inStock` consulta saldos en perchas activas asignadas al canal, seguimiento de inventario y umbral de Vendure antes de paginar/contar. Es una proyección de lectura de `WarehouseStockLocationStrategy` y `ProductVariantService.getSaleableStockLevel`, independiente del indicador eventualmente desactualizado del índice; las reservas conservan los bloqueos y reglas de Warehouse. Al modificar esa estrategia o política, actualizar este predicado y su integración de stock/umbral/paginación.
