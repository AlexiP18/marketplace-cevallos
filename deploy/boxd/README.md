# Despliegue en boxd

Máquina: `cevallos-marketplace`, región NYC, 2 vCPU y 8 GiB de RAM.

- Tienda: https://marketplace-cevallos.com/ (también `www.` y el alias de boxd `https://cevallos-marketplace.nyc.boxd.sh/`).
- Dashboard: https://marketplace-cevallos.com/dashboard
- Dominio en IONOS: registro A `@` → 206.223.233.65 y CNAME comodín `*` → `cevallos-marketplace.nyc.boxd.sh`, registrados en boxd con `boxd machine domain add`. El correo del dominio (MX) sigue en IONOS.
- Código desplegado: `/home/boxd/marketplace`.
- Node.js: 22, instalado en `/home/boxd/.nvm`.
- Configuración privada: `/home/boxd/.config/cevallos/{server,database,redis,storefront}.env`, modo 600. No copiar estos archivos a Git.

PostgreSQL 16 y Redis 7 arrancan mediante `docker compose -f deploy/boxd/compose.yml up -d`. Sus puertos solo escuchan en loopback. Los datos persisten en volúmenes Docker. Redis conserva AOF cada segundo y no expulsa claves.

API, Worker general, Worker de admisión y storefront son servicios systemd: `cevallos-api`, `cevallos-worker`, `cevallos-admission` y `cevallos-storefront`. Nginx escucha en 8000 y enruta API/dashboard/activos a 3000, y tienda a 3001. boxd termina HTTPS. Nginx establece el esquema HTTPS hacia Vendure y bloquea el buzón de desarrollo y GraphiQL. No publicar puertos de base de datos ni Redis mediante proxies boxd.

La máquina no se suspende ni hiberna automáticamente: los vencimientos de reservas requieren Workers activos. Esto mantiene consumo de créditos. Se programaron copias de máquina cada 24 horas con retención de 7 días. No sustituye verificar periódicamente una restauración.

## Operación

```bash
boxd machine exec cevallos-marketplace -- 'sudo systemctl status cevallos-api cevallos-worker cevallos-admission cevallos-storefront --no-pager'
boxd machine exec cevallos-marketplace -- 'sudo journalctl -u cevallos-api -n 50 --no-pager'
boxd machine exec cevallos-marketplace -- 'cd /home/boxd/marketplace && docker compose -f deploy/boxd/compose.yml ps'
boxd machine backup now cevallos-marketplace --json
```

Antes de actualizar, hacer una copia de seguridad. Compilar con Node 22; para el servidor cargar `server.env` y ejecutar `npx vendure build all` desde `apps/server`. Para la tienda, una vez activa la API de la misma versión, cargar `storefront.env` en el entorno del shell y ejecutar `npm run build -w storefront`. Reiniciar los servicios después de verificar cada compilación. La API aplica migraciones al arrancar; no habilitar `synchronize`.

## Alcance de la copia inicial

Se copiaron PostgreSQL e imágenes del equipo local. Se renovaron JWT, secretos de infraestructura y contraseña del superadministrador; las sesiones copiadas se invalidaron. Las credenciales de acceso se entregan en un archivo privado del equipo del propietario. El despliegue no sincroniza automáticamente nuevos cambios locales.

No se copiaron las colas Redis locales; las reservas persistidas se recuperan mediante el reconciliador existente. No iniciar pedidos reales hasta revisar pagos, tarifas, datos publicados y comunicaciones. Los correos transaccionales salen por SMTP de Mailgun con el dominio raíz (SPF, DKIM `pic._domainkey` y CNAME de seguimiento `email` publicados en IONOS). `server.env` define `EMAIL_FROM`, `SMTP_HOST=smtp.mailgun.org`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER` y `SMTP_PASSWORD`; desactivar el seguimiento de clics en Mailgun para no reescribir los enlaces de contraseña. `deploy.sh` carga `server.env` con `source` de bash, además de systemd y `dotenv`: los valores con espacios, `<`, `>`, `$` o comillas van entre comillas simples, por ejemplo `EMAIL_FROM='"CalzArte" <no-reply@marketplace-cevallos.com>'`. Sin ellas el despliegue falla antes de compilar («syntax error near unexpected token»), sin tocar el release activo. El aviso de cada solicitud de taller nueva va al correo de soporte técnico de Dashboard → Ayuda y soporte (ECOMM-100), sin variables de servidor.

## Imágenes en Cloudinary (ECOMM-102)

**Configuración** (`server.env`):
- `CLOUDINARY_URL='cloudinary://<api_key>:<api_secret>@<cloud_name>'`, copiada de Cloudinary → Settings → API Keys;
- `CLOUDINARY_FOLDER=calzarte`. En desarrollo se usa `calzarte-dev`, para no mezclar pruebas con imágenes reales.

**Cómo se guardan:**
- Con `CLOUDINARY_URL`, los originales y vistas previas se guardan en Cloudinary y las URLs públicas salen de su CDN con `f_auto,q_auto`. Sin esa variable se usa el disco (`/home/boxd/cevallos-shared/assets`), como antes.
- Las imágenes nuevas van a `talleres/<código del canal>/…`, o a `marketplace/…` si las sube el superadministrador.
- Antes de guardar un original se gira según su EXIF, se reduce a 2000 px y se le quitan los metadatos (GPS incluido).
- La caché de transformaciones de las URLs antiguas (`/assets/…?preset=`) sigue en disco.

**Optimizador de la tienda:** acepta imágenes de cualquier cuenta de `res.cloudinary.com`, porque cada taller puede usar la suya, pero solo la ruta de entrega de imágenes (`/<cuenta>/image/upload/…`). No hay variable para restringirlo a una cuenta: rompería las fotos de las cuentas de los talleres.

**Migración de las imágenes existentes:** copia los archivos del disco con las mismas rutas, así que la base de datos no cambia. Se ejecuta en el release activo, después del despliegue que activa Cloudinary:

```bash
boxd machine exec cevallos-marketplace -- 'cd /home/boxd/marketplace/apps/server && set -a && . ~/.config/cevallos/server.env && set +a && node dist/migrate-assets-to-cloudinary.js'          # simulación
boxd machine exec cevallos-marketplace -- 'cd /home/boxd/marketplace/apps/server && set -a && . ~/.config/cevallos/server.env && set +a && node dist/migrate-assets-to-cloudinary.js --apply'
```

- **Hasta migrar**, las URLs nuevas de imágenes antiguas apuntan al CDN y no cargan. Por eso se migra justo después del despliegue. Las URLs antiguas en caché (`/assets/…`) siguen leyendo del disco.
- **Se puede repetir:** omite lo que ya está en Cloudinary y comprueba cada archivo en el CDN.
- **No borra el disco.** Conserva la copia local hasta confirmar la tienda y el dashboard.

**Cuenta propia de cada taller (ECOMM-103):** desde Multivendedor → Imágenes, cada taller puede conectar su cuenta de Cloudinary. El secreto se cifra con `PAYMENT_CREDENTIALS_KEY`, la misma clave que PayPal.

- **Traslado:** al asignar una foto a un producto, un trabajo del Worker (`media-move-product-images`) la mueve a la cuenta del taller.
- **Si falla:** la foto se queda en el sistema y el taller ve una alerta.
- **Copias del sistema:** la tarea programada `media-delete-moved-copies` las borra a los 8 días.
- **Cuentas no permitidas:** un taller no puede conectar la cuenta del marketplace (`CLOUDINARY_URL`).

**Volver al disco:** quitar `CLOUDINARY_URL` y reiniciar `cevallos-api`, `cevallos-worker` y `cevallos-admission`. Las imágenes subidas mientras estaba activo Cloudinary solo existen allí: habría que descargarlas antes.

## Actualizaciones automáticas desde GitLab

El job `deploy-production` se ejecuta únicamente para `main` protegida, después de validar OpenSpec, tipos y las pruebas del verificador de entrega, en pipelines de push o lanzados desde la interfaz. Los merge requests no despliegan. `resource_group` y un bloqueo en la máquina evitan despliegues simultáneos. El job fija la región NYC.

Requiere una variable GitLab `BOXD_TOKEN` enmascarada y protegida, con alcance de entorno `production`. Es una clave de boxd con acceso a la organización; la plataforma no ofrece aquí una clave restringida a esta única máquina. Debe renovarse antes de su vencimiento. No guardar esta clave ni los secretos de la aplicación en el código.

El pipeline envía un archivo Git del commit, instala dependencias y compila el servidor en `/home/boxd/releases/<sha>-<pipeline>`. Los datos persistentes se comparten desde `/home/boxd/cevallos-shared`, y los secretos permanecen fuera de los releases. Solo tras compilar el servidor:

1. detiene la API y los Workers;
2. guarda un dump privado de PostgreSQL;
3. activa el release y arranca la API, que aplica las migraciones;
4. reinicia los Workers;
5. compila la tienda;
6. reinicia la tienda.

La API tiene una breve interrupción durante la activación y las migraciones.

La tienda se compila contra la API nueva ya activa, porque su prerenderizado consulta la Shop API (ECOMM-71). Mientras compila, unos minutos, la tienda anterior sigue sirviendo desde su release y habla con la API nueva; puede mostrar errores en funciones cuyo contrato cambió.

Si falla la activación o el build de la tienda, el script intenta volver al código anterior y reiniciar servicios. No revierte migraciones de base de datos: si son incompatibles con el código anterior, se necesita recuperar el dump. Las copias SQL y releases quedan en disco para recuperación; revisar periódicamente su espacio y retención. El buzón `/mailbox` y Mailpit son recursos de desarrollo; producción envía por Mailgun.

La automatización original se verificó en [ECOMM-47](https://linear.app/joel-penaloza/issue/ECOMM-47).
La ampliación de verificación y evidencia de ECOMM-50 requiere combinar su MR para
ejecutarse en el job real de producción; una comprobación de solo lectura no la despliega.

## OpenSpec, Linear, GitLab y boxd

El [flujo del proyecto](../../openspec/README.md) enlaza la tarea ECOMM con el cambio
OpenSpec y el MR. La [capacidad de entrega](../../openspec/specs/delivery-workflow/spec.md)
define qué debe comprobarse para confirmar una versión operativa.

Después de la activación existente, el job consulta `deployed-revision` y exige
que API, Workers general/admisión y storefront estén activos. El verificador
compara ese SHA con `CI_COMMIT_SHA` y comprueba por HTTPS tienda, dashboard y Shop
API. Una respuesta HTTP 200 con errores GraphQL, otro tipo de contenido o una
redirección a otro origen no se acepta como disponibilidad correcta.
Los fallos de red y respuestas 502/503/504 del mismo origen se reintentan hasta
tres veces, con dos segundos de espera y timeout de quince segundos por intento,
para tolerar el arranque de los servicios. El resto de errores se rechaza sin reintentos.

Solo tras pasar todas las comprobaciones se conserva `deployment.json` como
artefacto del job durante un año. Incluye SHA, fecha, servicios, respuestas públicas,
URL de producción, enlaces a commit/pipeline/job/OpenSpec y los IDs ECOMM encontrados
en el mensaje del commit. No contiene secretos ni datos de clientes. El historial
de entornos de GitLab sigue siendo el registro de despliegues; el informe lo complementa.

Para validar nuevamente una revisión esperada sin desplegar, sustituye el SHA
del ejemplo por el commit que quieres comprobar:

```bash
boxd machine exec cevallos-marketplace --region nyc --json --timeout 30 -- 'bash -s' < deploy/boxd/probe-deployment.sh > /tmp/boxd-verification.json
node deploy/boxd/verify-deployment.mjs "SHA_ESPERADO_DE_40_CARACTERES" /tmp/boxd-verification.json > /tmp/deployment.json
```

Registra en Linear el enlace al job de producción, SHA, URL e informe cuando el
alcance incluya entrega. La integración GitLab/Linear puede cambiar el estado al
combinar; eso no sustituye comprobar el job. El responsable o agente registra la
evidencia mediante la conexión existente: no se añade otro token de Linear al CI.

Si falla esta verificación posterior, el nuevo release puede estar activo y el
job quedar fallido. No dispara por sí misma el rollback del script de activación,
ni revierte migraciones. Revisa SHA, servicios y respaldos antes de reintentar.
La verificación es una comprobación de disponibilidad, no ejecuta compras ni valida
pagos, stock, QR o rendimiento.

## Nginx

La configuración activa está en `/etc/nginx/sites-available/cevallos` (enlazada desde `sites-enabled`) y **no la instala el pipeline**: al cambiar `deploy/boxd/nginx.conf`, copiarla a mano, validar con `sudo nginx -t` y recargar con `sudo systemctl reload nginx`. Los búferes de cabeceras del proxy (`proxy_buffer_size 16k`) evitan el 502 «upstream sent too big header» en `/es`, donde Next envía cabeceras `Link` de más de 4 KB.
