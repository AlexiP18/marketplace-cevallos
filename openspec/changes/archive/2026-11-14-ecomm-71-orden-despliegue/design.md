## Orden
1. `npm ci` y build del servidor, sin tocar servicios.
2. Detener la API y los Workers, sincronizar los activos y guardar el dump (`stopped=true`).
3. Activar el release y arrancar la API, que aplica las migraciones al arrancar; esperar la Shop API.
4. Reiniciar los Workers, para que vencimientos y reservas no queden detenidos durante el build de la tienda.
5. Compilar la tienda con `storefront.env`. El prerenderizado usa la URL pública, que Nginx ya envía a la API nueva, y las URLs de los activos conservan el origen HTTPS.
6. Reiniciar la tienda y seguir con las comprobaciones existentes.

## Tienda anterior durante el build
`cevallos-storefront` arranca con `WorkingDirectory=/home/boxd/marketplace/apps/storefront`. El proceso conserva el directorio resuelto al arrancar, que es el del release anterior, aunque el enlace `live` ya apunte al nuevo. Sigue sirviendo su `.next` hasta reiniciarse. Durante ese intervalo usa la API nueva: las consultas cuyo contrato cambió pueden fallar.

## Fallos
Cualquier error posterior a `stopped=true`, incluido el build de la tienda, ejecuta el rollback: vuelve el enlace al release anterior y reinicia los servicios. No revierte migraciones. Si una migración no es compatible con el código anterior, hay que recuperar el dump, como ya indicaba el runbook.

## Alternativas descartadas
- Compilar la tienda contra una API temporal en otro puerto exigiría aplicar las migraciones antes del dump, o usar una copia de la base.
- Desplegar en dos fases (primero el backend, después la tienda) duplica el trabajo en cada cambio de contrato.
