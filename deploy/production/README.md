# Despliegue en producción (Oracle Cloud)

Desde ECOMM-111 la producción se ejecuta en una máquina de **Oracle Cloud**. Hasta el 22/11/2026 se ejecutaba en boxd (`cevallos-marketplace`, NYC), que se detuvo por falta de crédito y ya no se usa.

- **Tienda:** https://marketplace-cevallos.com/ (también `www.`).
- **Dashboard:** https://marketplace-cevallos.com/dashboard
- **Máquina:** región Ashburn (`us-ashburn-1`), forma `VM.Standard3.Flex` (Intel x86_64), Ubuntu 24.04. IP pública `157.151.232.8`.
- **DNS en IONOS:** registros A `@` y `www` → `157.151.232.8`. El correo del dominio (MX), SPF, DKIM `pic._domainkey` y el CNAME `email` de Mailgun siguen en IONOS.
- **Red de Oracle:** la *Default Security List for cevallos-vcn* (la de la subred pública) admite TCP 22, 80, 443 y 2222. No abrir PostgreSQL, Redis ni los puertos internos 3000, 3001 y 8000.

## Usuario y rutas

Todo se ejecuta con el usuario **`boxd`**. El nombre se conservó al dejar boxd, para que las rutas y `deploy.sh` no cambiaran.

- Código activo: `/home/boxd/marketplace`, enlace al release activo en `/home/boxd/releases/<sha>-<pipeline>`.
- Datos compartidos entre releases: `/home/boxd/cevallos-shared` (`assets` y `private-jobs`).
- Copias de la base de datos antes de cada activación: `/home/boxd/cevallos-backups`.
- Node.js 22 con nvm en `/home/boxd/.nvm`. Los servicios usan el enlace estable `/home/boxd/.local/bin/node`: al actualizar Node, apuntarlo a la versión nueva y reiniciar los servicios.
- Configuración privada: `/home/boxd/.config/cevallos/{server,database,redis,storefront}.env`, modo 600. No copiar estos archivos a Git.

## Componentes

- **PostgreSQL 16 y Redis 7:** `docker compose -f /home/boxd/cevallos-compose.yml up -d`, copia de `compose.yml`. Sus puertos solo escuchan en loopback y los datos persisten en volúmenes Docker. Redis conserva AOF cada segundo y no expulsa claves.
- **Servicios systemd:** `cevallos-api`, `cevallos-worker`, `cevallos-admission` y `cevallos-storefront`. Las unidades están en `systemd/`; se instalan a mano en `/etc/systemd/system/`.
- **nginx:**
  - `nginx-front.conf` (`/etc/nginx/sites-available/cevallos-front`): entrada pública. Termina HTTPS con el certificado de Let's Encrypt y redirige HTTP a HTTPS.
  - `nginx.conf` (`/etc/nginx/sites-available/cevallos`): sitio interno en `127.0.0.1:8000`. Enruta API, dashboard y activos a 3000 y la tienda a 3001, y bloquea el buzón de desarrollo y GraphiQL.
  - Ninguno de los dos lo instala el pipeline: al cambiarlos, copiarlos a mano, validar con `sudo nginx -t` y recargar con `sudo systemctl reload nginx`.
- **HTTPS:** certbot (`certbot.timer`) renueva el certificado automáticamente. Se emitió sin correo de contacto, para no publicar el del propietario.
- **SSH:** escucha en los puertos 22 y 2222 (`/etc/ssh/sshd_config.d/10-puertos.conf`, con `ssh.socket` enmascarado). La red del propietario bloquea el 22 de salida, así que desde su equipo se entra por el 2222. GitLab usa el 22.

Los Workers deben estar activos siempre: los vencimientos de reservas dependen de ellos.

## Operación

Desde el equipo del propietario, con la entrada `oracle-cevallos` de `~/.ssh/config`:

```bash
ssh oracle-cevallos 'sudo systemctl status cevallos-api cevallos-worker cevallos-admission cevallos-storefront --no-pager'
ssh oracle-cevallos 'sudo journalctl -u cevallos-api -n 50 --no-pager'
ssh oracle-cevallos 'sudo docker ps'
ssh oracle-cevallos 'cat /home/boxd/.config/cevallos/deployed-revision'
```

**Copias de seguridad:**
- `deploy.sh` guarda un `pg_dump` antes de cada activación.
- No hay copia diaria automática de la máquina, como la que hacía boxd. Pendiente: programar en Oracle copias del volumen de arranque (*Block Volume backup policy*) o un `pg_dump` diario con copia de `cevallos-shared` al almacenamiento de objetos.

## Datos iniciales (ECOMM-111)

La base de datos y las imágenes se copiaron de la **base local de desarrollo** el 23/11/2026; no se recuperaron los datos de boxd. En consecuencia:
- los usuarios, talleres, productos y pedidos son los de desarrollo, con sus contraseñas de prueba;
- **la contraseña del superadministrador es la de desarrollo:** cambiarla desde el dashboard;
- las credenciales de PayPal o Cloudinary guardadas en desarrollo se cifraron con la clave de desarrollo y no se pueden leer con `PAYMENT_CREDENTIALS_KEY` de producción: hay que volver a conectarlas.

## Correo

Los correos transaccionales salen por SMTP de Mailgun con el dominio raíz. Oracle bloquea el puerto 25, pero Mailgun usa el 587.

`server.env` define `EMAIL_FROM` y, para enviar, `SMTP_HOST=smtp.mailgun.org`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER` y `SMTP_PASSWORD`. **Sin `SMTP_HOST` los correos no salen:** se guardan como archivos en el servidor. Tras completarlo, reiniciar `cevallos-api`, `cevallos-worker` y `cevallos-admission`.

`deploy.sh` carga `server.env` con `source` de bash, además de systemd: los valores con espacios, `<`, `>`, `$` o comillas van entre comillas simples, por ejemplo `EMAIL_FROM='"CalzArte" <no-reply@marketplace-cevallos.com>'`. Desactivar el seguimiento de clics en Mailgun para no reescribir los enlaces de contraseña. El aviso de cada solicitud de taller nueva va al correo de soporte técnico de Dashboard → Ayuda y soporte (ECOMM-100).

## Base de datos (ECOMM-129)

Cada proceso (API, Worker y admisión) abre su propio pool de Postgres, de `DB_POOL_MAX` conexiones (10 por defecto).

Los límites de tiempo son opcionales y conviene ponerlos solo en la API, con un `Environment=` en un override de systemd de `cevallos-api`:

- `DB_STATEMENT_TIMEOUT_MS=120000`: una consulta no dura más que la espera de nginx;
- `DB_IDLE_TX_TIMEOUT_MS=60000`: corta una transacción abandonada.

No van en `server.env`, porque ese archivo también lo usa el Worker, que genera PDF y Excel largos. La API aplica las migraciones al arrancar, pero lo hace sin estos límites (`apps/server/src/migration-config.ts`): un índice o un relleno largo no se cancela.

## Imágenes (ECOMM-102, 103 y 105)

**Almacenamiento del sistema: el disco del servidor** (`/home/boxd/cevallos-shared/assets`). Desde ECOMM-135 el marketplace **no tiene una cuenta de Cloudinary general**: `CLOUDINARY_URL` se ignora (el servidor avisa si sigue definida) y Cloudinary solo se usa en la cuenta propia de cada taller.

**Al guardar:**
- las imágenes nuevas van a `talleres/<código del canal>/…`, o a `marketplace/…` si las sube el superadministrador;
- antes de guardar un original se gira según su EXIF, se reduce a 2000 px y se le quitan los metadatos (GPS incluido).

**Cupo por taller (ECOMM-105):** cada taller tiene **5 GB** de imágenes en el sistema (`WORKSHOP_IMAGE_QUOTA_GB` en `server.env`; por defecto 5).
- **Cálculo:** suma el tamaño de los originales asignados a su canal. No cuentan las fotos trasladadas a su Cloudinary.
- **Desde el 80 %:** el taller ve un aviso en Multivendedor → Imágenes y en la campana del dashboard, que le sugiere conectar su Cloudinary.
- **Al 100 %:** se rechazan sus subidas nuevas, salvo que tenga Cloudinary conectado.

**Cuenta de Cloudinary propia de cada taller (ECOMM-103):** se conecta desde Multivendedor → Imágenes. El secreto se cifra con `PAYMENT_CREDENTIALS_KEY`, la misma clave que PayPal.
- **Al conectarla:** se trasladan las fotos de productos existentes, lo que libera el cupo.
- **Después:** cada foto pasa a la cuenta del taller cuando se asigna a un producto, con el trabajo del Worker `media-move-product-images`.
- **Lo que no se traslada:** el logo, los QR de cobro, el fondo de la tienda ni las fotos del personal.
- **Si la cuenta falla:** la foto se queda en el sistema y el taller ve una alerta.
- **Copias del sistema:** la tarea `media-delete-moved-copies` las borra a los 8 días.
- **Carpeta en la cuenta del taller:** `CLOUDINARY_FOLDER` (en producción `calzarte`, el valor por defecto si no se define; en desarrollo `calzarte-dev`).

**Optimizador de la tienda:** acepta imágenes de cualquier cuenta de `res.cloudinary.com`, porque cada taller puede usar la suya, pero solo la ruta de entrega de imágenes (`/<cuenta>/image/upload/…`).

## Actualizaciones automáticas desde GitLab

El job `deploy-production` se ejecuta únicamente para `main` protegida, después de validar OpenSpec, tipos y las pruebas del verificador de entrega, en pipelines de push o lanzados desde la interfaz. Los merge requests no despliegan. `resource_group` y un bloqueo en la máquina evitan despliegues simultáneos.

**Acceso de GitLab a la máquina:**
- Variable de GitLab **`DEPLOY_SSH_KEY`**: de tipo archivo, protegida, con alcance de entorno `production`. Es una clave ED25519 exclusiva para despliegues, autorizada solo para el usuario `boxd` y sin reenvío de puertos ni terminal.
- **Rotación:** generar una clave nueva, sustituir la línea `gitlab-ci-deploy-cevallos` de `/home/boxd/.ssh/authorized_keys` y actualizar la variable.
- `DEPLOY_HOST` y `DEPLOY_USER` están en `.gitlab-ci.yml`.
- `known_hosts` fija la clave de identidad del servidor: si se recrea la máquina, actualizarla.
- La antigua variable `BOXD_TOKEN` ya no se usa y puede borrarse.

`ci-deploy.sh` envía por SSH un archivo Git del commit al release `/home/boxd/releases/<sha>-<pipeline>` y ejecuta allí `deploy.sh`. Ese script instala dependencias y compila el servidor. Solo tras compilarlo:

1. detiene la API y los Workers;
2. guarda un dump privado de PostgreSQL;
3. activa el release y arranca la API, que aplica las migraciones;
4. reinicia los Workers;
5. compila la tienda;
6. reinicia la tienda.

La API tiene una breve interrupción durante la activación y las migraciones. En una máquina nueva, `deploy.sh` admite el primer despliegue, sin release anterior.

La tienda se compila contra la API nueva ya activa, porque su prerenderizado consulta la Shop API (ECOMM-71). Mientras compila, unos minutos, la tienda anterior sigue sirviendo desde su release y habla con la API nueva; puede mostrar errores en funciones cuyo contrato cambió.

Si falla la activación o el build de la tienda, el script intenta volver al código anterior y reiniciar servicios; en el primer despliegue los deja detenidos. No revierte migraciones de base de datos: si son incompatibles con el código anterior, se necesita recuperar el dump. Las copias SQL y los releases quedan en disco para recuperación; revisar periódicamente su espacio y retención.

## Verificación de la entrega

Después de activar, el job ejecuta `probe-deployment.sh` en la máquina: consulta `deployed-revision` y exige que API, Workers general y de admisión y storefront estén activos. `verify-deployment.mjs` compara ese SHA con `CI_COMMIT_SHA` y comprueba por HTTPS tienda, dashboard y Shop API.
- Una respuesta HTTP 200 con errores GraphQL, otro tipo de contenido o una redirección a otro origen no se acepta como disponibilidad correcta.
- Los fallos de red y las respuestas 502, 503 y 504 del mismo origen se reintentan hasta tres veces, con dos segundos de espera y un timeout de quince segundos por intento. El resto de errores se rechaza sin reintentos.

Solo tras pasar todas las comprobaciones se conserva `deployment.json` como artefacto del job durante un año. Incluye SHA, fecha, servicios, respuestas públicas, URL de producción, enlaces a commit, pipeline, job y OpenSpec, y los IDs ECOMM del mensaje del commit. No contiene secretos ni datos de clientes.

Para validar otra vez una revisión sin desplegar, desde el equipo del propietario:

```bash
out=$(ssh oracle-cevallos 'sudo -u boxd bash -s' < deploy/production/probe-deployment.sh); code=$?
EXIT_CODE=$code OUTPUT=$out node -e 'console.log(JSON.stringify({exit_code:Number(process.env.EXIT_CODE),output:process.env.OUTPUT}))' > /tmp/verificacion.json
node deploy/production/verify-deployment.mjs "SHA_ESPERADO_DE_40_CARACTERES" /tmp/verificacion.json
```

Registra en Linear el enlace al job de producción, el SHA, la URL y el informe cuando el alcance incluya entrega. La integración GitLab/Linear puede cambiar el estado al combinar; eso no sustituye comprobar el job.

Si falla esta verificación posterior, el nuevo release puede estar activo y el job quedar fallido. No dispara por sí misma el rollback del script de activación ni revierte migraciones. Revisa SHA, servicios y respaldos antes de reintentar. La verificación es una comprobación de disponibilidad: no ejecuta compras ni valida pagos, stock, QR o rendimiento.

### Latencia en producción (RNF-03)

El job manual `rnf03-production-latency` mide desde el runner de GitLab la portada del catálogo, un filtro de talla con `inStock`, una búsqueda por término y la página `/es`, con 1, 5 y 10 solicitudes simultáneas (150 muestras y 10 calentamientos por operación y nivel). Incluye red pública, TLS, nginx, API y tienda. Solo hace lecturas anónimas: no inicia sesión, no usa secretos y no escribe datos; el QR de bodega queda fuera porque requiere sesión de personal.

Pone unas 2400 solicitudes en cerca de 2 minutos sobre la tienda pública, por eso no corre solo: se ejecuta con *Run* en el pipeline de un MR o de `main`. Comparte `resource_group` con el despliegue. El job falla si alguna respuesta tarda 800 ms o más, si una respuesta no es 200 o si redirige; al primer error deja de enviar solicitudes. Conserva `rnf-03-produccion.json` como artefacto durante un año, también con un informe parcial (`complete: false`) si la medición se corta. La latencia incluye la distancia entre el runner y Ashburn, que no es la de un comprador en Ecuador.

## OpenSpec, Linear y GitLab

El [flujo del proyecto](../../openspec/README.md) enlaza la tarea ECOMM con el cambio OpenSpec y el MR. La [capacidad de entrega](../../openspec/specs/delivery-workflow/spec.md) define qué debe comprobarse para confirmar una versión operativa.
