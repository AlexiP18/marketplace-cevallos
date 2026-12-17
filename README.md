# CalzArte — Marketplace de calzado de Cevallos

**CalzArte (GAD Cevallos HUB)** es un marketplace multivendedor para los talleres de calzado de Cevallos (Tungurahua, Ecuador). Cada taller publica sus modelos, gestiona su bodega y cobra sus ventas. El comprador ve un catálogo común, elige talla, color y materiales, y paga a cada taller en un mismo carrito.

| | |
|---|---|
| **Tienda** | https://marketplace-cevallos.com |
| **Dashboard** (talleres, bodega y administración) | https://marketplace-cevallos.com/dashboard |
| **Seguimiento del trabajo** | [Linear — proyecto ECOMM](https://linear.app/joel-penaloza/project/marketplace-de-calzado-cevallos-vendure-0f7ee730b5f8) |
| **Código, revisiones y despliegues** | [GitLab](https://gitlab.com/developer_joelpp/marketplace-cevallos) |

Está construido con [Vendure 3.7](https://docs.vendure.io) (backend GraphQL y dashboard) y [Next.js 16](https://nextjs.org/docs) (tienda), en un monorepo con *npm workspaces*.

---

## Contenido

1. [Qué hace el sistema](#qué-hace-el-sistema)
2. [Arquitectura](#arquitectura)
3. [Flujos principales](#flujos-principales)
4. [Estructura del repositorio](#estructura-del-repositorio)
5. [Requisitos](#requisitos)
6. [Puesta en marcha en local](#puesta-en-marcha-en-local)
7. [Despliegue en la nube](#despliegue-en-la-nube)
8. [Pruebas y comprobaciones](#pruebas-y-comprobaciones)
9. [Forma de trabajo: OpenSpec, Linear y GitLab](#forma-de-trabajo-openspec-linear-y-gitlab)
10. [Documentación relacionada](#documentación-relacionada)

---

## Qué hace el sistema

### Para el comprador (tienda)
- **Catálogo:** catálogo de calzado con búsqueda por nombre, código, estilo o tipo, y filtros por talla, color, capellada y suela.
- **Ficha del producto:**
  - opciones con color e ícono;
  - las opciones sin existencias aparecen desactivadas, con la etiqueta «Agotado»;
  - guía de tallas de la horma de cada taller, con «Medir mi pie».
- **Dos vistas:**
  - **Al detal**, con precios;
  - **Mayorista B2B**, por curvas y sin precios: se cotiza por WhatsApp.
- **Carrito multi-taller:**
  - el stock se reserva durante 45 minutos;
  - el comprador paga a cada taller con PayPal o con billeteras digitales (QR o enlace) y sube el comprobante;
  - recibe correos de compra, pago, envío y cancelación.
- **Cuenta:** registro con verificación de correo, cédula o RUC y teléfono de Ecuador, pedidos, favoritos y reseñas verificadas.
- **Idiomas y talleres:** español (principal), inglés y alemán; página propia de cada taller con su ubicación en Google Maps; centro de «Ayuda y soporte».

### Para el taller (dashboard)
- **Alta y aprobación:** solicitud de alta y aprobación por el superadministrador; cada taller tiene su canal.
- **Catálogo de calzado:**
  - variantes por talla, color, capellada y suela;
  - precios por características;
  - SKU generados por el backend.
- **Imágenes:**
  - se guardan en el servidor, con un cupo de 5 GB por taller;
  - opcionalmente, en la cuenta de Cloudinary del propio taller.
- **Cobros:** su cuenta de PayPal Business (credenciales cifradas) y los QR de sus billeteras digitales.
- **Estadísticas:** ventas, demanda, existencias, reposición y rotación, con exportación a Excel.
- **Reseñas:** respuesta y moderación de las reseñas de sus productos.

### Para la bodega (roles bodeguero y despachador)
- **Recepción y ubicación:** recepción de pares, ubicación en perchas, traslados, existencias y kardex.
- **Etiquetas:** diseño e impresión de etiquetas PDF con un QR único por par.
- **Pedidos:** alistamiento con lector de cámara (QR y Code 128), revisión de comprobantes de pago y despacho.
- **Uso en móvil:** dashboard adaptado a celular.

### Para el superadministrador
- **Talleres:** aprueba, rechaza o suspende talleres.
- **Configuración común:** instituciones financieras, preguntas frecuentes y contactos de soporte.
- **Estadísticas:** agregadas de todo el marketplace.

Los requisitos detallados de cada función están en el [catálogo de OpenSpec](openspec/README.md) (`openspec/specs/`).

---

## Arquitectura

```mermaid
flowchart LR
    subgraph Usuarios
        C[Comprador<br/>navegador o móvil]
        T[Taller, bodega y<br/>superadministrador]
    end

    subgraph Servidor["Servidor de producción (Oracle Cloud, Ubuntu 24.04)"]
        NF[nginx de entrada<br/>HTTPS · Let's Encrypt]
        NI[nginx interno<br/>127.0.0.1:8000]
        SF[Tienda Next.js<br/>cevallos-storefront :3001]
        API[API Vendure<br/>GraphQL + dashboard<br/>cevallos-api :3000]
        WG[Worker general<br/>cevallos-worker]
        WA[Worker de admisión<br/>cevallos-admission]
        PG[(PostgreSQL 16<br/>Docker)]
        RD[(Redis 7 · BullMQ<br/>Docker)]
        FS[[Disco: imágenes y<br/>archivos privados]]
    end

    subgraph Externos["Servicios externos"]
        MG[Mailgun SMTP]
        PP[PayPal]
        CL[Cloudinary<br/>cuenta de cada taller]
    end

    C -->|HTTPS| NF
    T -->|HTTPS| NF
    NF --> NI
    NI -->|/| SF
    NI -->|/shop-api · /admin-api<br/>/dashboard · /assets| API
    SF -->|Shop API| API
    API --> PG
    API --> RD
    WG --> PG
    WG --> RD
    WA --> PG
    WA --> RD
    API --> FS
    WG --> FS
    WG -->|correos| MG
    API -->|cobros| PP
    API -->|fotos de productos| CL
```

**Componentes:**
- **API Vendure:** expone la Shop API (tienda), la Admin API y el dashboard. Al arrancar, aplica las migraciones de la base de datos.
- **Workers:**
  - el **de admisión** reserva el stock con una cola FIFO de concurrencia uno;
  - el **general** prepara las subórdenes y procesa los vencimientos de las reservas, los correos, la indexación, los PDF de etiquetas y los Excel.
- **PostgreSQL:** es la fuente de verdad, incluidos los vencimientos de las reservas.
- **Redis:** guarda las colas BullMQ. Si se pierde un trabajo, un reconciliador lo reconstruye desde PostgreSQL.
- **Tienda Next.js:** se compila contra la API de la misma versión. Precios, stock, permisos e identificadores los decide siempre el backend.

### Tecnologías

| Capa | Tecnología |
|---|---|
| Backend | Vendure 3.7.3, NestJS, TypeORM, GraphQL, TypeScript 5.8 |
| Dashboard | Dashboard de Vendure (React) con extensiones propias |
| Tienda | Next.js 16 (App Router, `cacheComponents`), React 19, next-intl, Tailwind, shadcn/Base UI |
| Datos y colas | PostgreSQL 16, Redis 7, BullMQ |
| Documentos | PDFKit, bwip-js y Canvas (etiquetas); SheetJS (Excel) |
| Correo | EmailPlugin con plantillas HTML propias, enviadas por Mailgun |
| Infraestructura | Oracle Cloud (VM x86_64), Docker Compose, systemd, nginx, certbot |
| CI/CD | GitLab CI con despliegue por SSH desde `main` protegida |

### Módulos del backend

Cada dominio es un plugin en `apps/server/src/plugins/`. Las reglas de separación (RNF-08) están en la [guía de arquitectura](docs/architecture.md).

| Plugin | Responsabilidad |
|---|---|
| `multivendor` | Talleres, canales, usuarios y roles de bodega, instituciones financieras y billeteras digitales |
| `footwear-catalog` | Campos de calzado, variantes, SKU, precios por características y publicación |
| `marketplace` | Reservas, subórdenes, vencimientos, PayPal por taller y archivos privados |
| `warehouse` | Perchas, movimientos, kardex, alistamiento, comprobantes y despacho |
| `labeling` | Plantillas e identidad de etiquetas, y PDF en el Worker |
| `statistics` | Informes y exportación a Excel |
| `media` | Imágenes: normalización, carpeta por taller, cupo y Cloudinary de cada taller |
| `notifications` | Correos transaccionales |
| `payments` | Adaptador de PayPal y cifrado de credenciales |
| `reviews` | Reseñas y calificaciones verificadas |
| `support` | Ayuda y soporte |
| `security` | Sesiones, JWT y protección de las API |
| `shared` | Componentes comunes del dashboard, como el lector de códigos |

---

## Flujos principales

### Compra con varios talleres

```mermaid
sequenceDiagram
    actor C as Comprador
    participant T as Tienda
    participant A as API
    participant W as Workers
    actor B as Taller / despachador

    C->>T: Elige talla, color y materiales (solo opciones con existencias)
    C->>T: Confirma el carrito
    T->>A: reserveMarketplaceCheckout
    A->>W: Cola de admisión (FIFO)
    W-->>A: Stock reservado 45 min, una suborden por taller
    A-->>C: Correo «Recibimos tu pedido» con lo que debe pagar a cada taller
    C->>A: Paga con PayPal o sube el comprobante de su billetera
    A-->>B: Correo «Comprobante por revisar»
    B->>A: Aprueba el pago
    A-->>C: Recibo de pago
    B->>A: Alista con el lector de QR y despacha
    A-->>C: Correo «Tu pedido va en camino»
    Note over A,W: Si vence el plazo sin pago, el Worker libera el stock<br/>y se envía el correo de cancelación
```

### Entrega continua

```mermaid
flowchart TD
    R[Rama de trabajo + cambio OpenSpec] --> MR[Merge request en GitLab]
    MR --> CK{CI: openspec-validate,<br/>type-check y pruebas,<br/>deployment-checks}
    CK -->|falla| R
    CK -->|pasa + revisión resuelta| M[Merge a main protegida]
    M --> D[deploy-production<br/>SSH a Oracle Cloud]
    D --> S1[Compila el servidor en un release nuevo]
    S1 --> S2[Detiene API y Workers<br/>y hace un pg_dump]
    S2 --> S3[Activa el release; la API aplica las migraciones]
    S3 --> S4[Reinicia los Workers<br/>y compila la tienda contra la API nueva]
    S4 --> V[Verificación: SHA activo, servicios<br/>y HTTPS de tienda, dashboard y Shop API]
    V -->|ok| E[deployment.json como evidencia<br/>y registro en Linear]
    S3 -.->|si falla| RB[Vuelve al release anterior<br/>sin revertir la base de datos]
```

---

## Estructura del repositorio

```
.
├── apps/
│   ├── server/                 # Backend Vendure
│   │   ├── src/plugins/        # Dominios del marketplace (ver tabla de módulos)
│   │   ├── src/migrations/     # Migraciones TypeORM (se aplican al arrancar la API)
│   │   ├── src/vendure-config.ts
│   │   ├── static/             # Plantillas de correo; assets/ y private-jobs/ en tiempo de ejecución
│   │   ├── test/               # Pruebas del backend
│   │   └── docker-compose.yml  # PostgreSQL, Redis y Mailpit para desarrollo
│   └── storefront/             # Tienda Next.js
│       ├── src/features/       # Funciones de compra (catálogo, productos, carrito, checkout…)
│       ├── src/platform/       # Transporte, i18n e infraestructura
│       └── tests/
├── deploy/
│   ├── production/             # Runbook, deploy.sh, ci-deploy.sh, nginx, systemd y verificación
│   ├── MARKETPLACE.md          # Redis, colas, reservas, cobros, PDF y Excel
│   └── SECURITY.md
├── docs/                       # Arquitectura, marca, catálogo y verificaciones
├── openspec/                   # Requisitos (specs/) y cambios (changes/)
├── .gitlab-ci.yml
├── AGENTS.md · CONTRIBUTING.md
└── package.json                # Workspaces y scripts de la raíz
```

---

## Requisitos

### Local (desarrollo)

| Requisito | Versión o detalle |
|---|---|
| Sistema operativo | Linux, macOS o Windows con WSL2 |
| Node.js | **22** (recomendado con [nvm](https://github.com/nvm-sh/nvm)) |
| npm | 10 o superior (incluido con Node 22) |
| Docker | Docker Engine o Desktop con **Docker Compose v2**, para PostgreSQL, Redis y Mailpit |
| Git | Cualquier versión reciente |
| Memoria | 8 GB de RAM como mínimo; compilar servidor, dashboard y tienda usa 3–4 GB |
| Disco | ~5 GB para dependencias, builds y datos |
| Navegador | Chrome o Firefox actuales. El lector de cámara necesita HTTPS o `localhost` |

**Bibliotecas nativas:** `canvas` (etiquetas PDF) trae binarios precompilados para Linux x64 y macOS. Si `npm ci` intenta compilarlo, instala cairo, pango, libjpeg, giflib y librsvg. En Debian o Ubuntu:

```bash
sudo apt install build-essential pkg-config libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
```

**Puertos locales:**

| Puerto | Servicio |
|---|---|
| 3000 | API Vendure y dashboard |
| 3001 | Tienda |
| 6543 | PostgreSQL |
| 6479 | Redis |
| 1025 / 8025 | Mailpit (SMTP y bandeja web) |
| 8026 | WhatsApp local (`npm run dev:whatsapp`, opcional) |

### Nube (producción)

| Requisito | Producción actual |
|---|---|
| Máquina | VM Linux **x86_64**. En uso: Oracle Cloud `VM.Standard3.Flex`, región Ashburn |
| Tamaño mínimo | **2 vCPU, 8 GB de RAM y 100 GB de disco**. En uso: 4 vCPU y 32 GB |
| Sistema | Ubuntu 24.04 LTS |
| Software | Node 22 (nvm), Docker y Compose v2, nginx, certbot y rsync |
| Red | Puertos de entrada **80 y 443** (web) y **22** (SSH de GitLab); en producción, también 2222. PostgreSQL, Redis y los puertos internos 3000, 3001 y 8000 no se exponen |
| Dominio | Registros A `@` y `www` hacia la IP pública (DNS en IONOS) |
| Correo | Cuenta de Mailgun con el dominio verificado (SPF y DKIM) y SMTP por el puerto 587 |
| Opcionales | Cuentas PayPal Business y Cloudinary de cada taller, que conecta cada taller desde el dashboard |
| GitLab | Variable protegida `DEPLOY_SSH_KEY` (tipo archivo, entorno `production`) |

---

## Puesta en marcha en local

### 1. Clonar e instalar

```bash
git clone https://gitlab.com/developer_joelpp/marketplace-cevallos.git
cd marketplace-cevallos
nvm use 22            # o asegúrate de tener Node 22
npm ci
```

### 2. Levantar PostgreSQL, Redis y Mailpit

```bash
docker compose -f apps/server/docker-compose.yml up -d postgres_db redis mailpit
```

PostgreSQL queda en `localhost:6543`, Redis en `localhost:6479` y la bandeja de Mailpit en http://localhost:8025. Solo escuchan en `127.0.0.1`.

### 3. Configurar las variables de entorno

```bash
cp apps/server/.env.example apps/server/.env
cp apps/storefront/.env.example apps/storefront/.env.local
```

**`apps/server/.env`:** los valores del ejemplo ya apuntan a los contenedores locales. Revisa estos:

| Variable | Valor en local |
|---|---|
| `APP_ENV` | `dev` |
| `JWT_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `DB_*` | `localhost`, `6543`, `vendure`, `vendure`, `vendure_password` |
| `REDIS_HOST` y `REDIS_PORT` | `127.0.0.1` y `6479` |
| `EMAIL_FROM` y `SMTP_*` | Para ver los correos en Mailpit: `EMAIL_FROM='"CalzArte" <no-reply@calzarte.local>'`, `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025` y `SMTP_SECURE=false` |
| `CLOUDINARY_URL` | **No la definas** (ECOMM-135): las imágenes del sistema se guardan en `apps/server/static/assets`; Cloudinary solo existe en la cuenta propia de cada taller |

**`apps/storefront/.env.local`:**

```bash
VENDURE_SHOP_API_URL=http://localhost:3000/shop-api
VENDURE_CHANNEL_TOKEN=<token del canal de la tienda>   # Dashboard → Ajustes → Canales; __default_channel__ si no se cambió
NEXT_PUBLIC_SITE_URL=http://localhost:3001
NEXT_PUBLIC_SITE_NAME='CalzArte — GAD Cevallos HUB'
REVALIDATION_SECRET=<una cadena aleatoria>
```

> **Nunca subas** `.env` ni `.env.local` a Git: contienen secretos.

### 4. Cargar la base de datos

Las migraciones del proyecto parten de un esquema que ya existía. Una base **vacía no arranca solo con migraciones**: hay que restaurar una copia (`pg_dump`) de otro entorno, por ejemplo la que entregue el responsable del proyecto.

```bash
docker compose -f apps/server/docker-compose.yml exec -T postgres_db \
  pg_restore -U vendure -d vendure --no-owner --no-acl < respaldo.dump
```

Si la copia es anterior a las últimas migraciones, la API aplica las pendientes al arrancar.

### 5. Arrancar

```bash
npm run dev                # API, Worker, dashboard y tienda
# o por separado:
npm run dev:server         # backend completo (API + Worker + dashboard)
npm run dev:storefront     # solo la tienda
```

| Dirección | Qué es |
|---|---|
| http://localhost:3001 | Tienda |
| http://localhost:3000/dashboard | Dashboard |
| http://localhost:3000/shop-api | Shop API (GraphQL) |
| http://localhost:3000/admin-api | Admin API (GraphQL) |
| http://localhost:8025 | Correos capturados por Mailpit |

El superadministrador es el que exista en la base restaurada. En una base nueva, Vendure lo crea con `SUPERADMIN_USERNAME` y `SUPERADMIN_PASSWORD`. **No uses `superadmin`/`superadmin` fuera de tu equipo:** fuera de `APP_ENV=dev` la API se niega a arrancar con esa contraseña.

### Opcional: backend en contenedores

```bash
docker compose -f apps/server/docker-compose.yml --profile application up -d --build api worker reservation_worker
```

Arranca la API, el Worker general y el de admisión como contenedores separados. Los detalles están en [deploy/MARKETPLACE.md](deploy/MARKETPLACE.md).

---

## Despliegue en la nube

La producción se despliega **sola** desde GitLab: cada merge a `main` protegida ejecuta el job `deploy-production` (ver [Entrega continua](#entrega-continua)). Los merge requests nunca despliegan.

### Preparar un servidor nuevo (una sola vez)

El procedimiento completo está en el **[runbook de producción](deploy/production/README.md)**. En resumen:

1. **Crear la VM:** Ubuntu 24.04 x86_64 con IP pública, y abrir los puertos 22, 80 y 443 en la red del proveedor.
2. **Instalar el software base:**
   ```bash
   sudo apt install docker.io docker-compose-v2 nginx certbot python3-certbot-nginx git rsync build-essential
   ```
3. **Crear el usuario y las carpetas:**
   - el usuario `boxd`, con `sudo` y en el grupo `docker`;
   - las carpetas `~/releases`, `~/cevallos-shared/{assets,private-jobs}`, `~/cevallos-backups` y `~/.config/cevallos` (modo 700);
   - Node 22 con nvm, y el enlace `~/.local/bin/node`.
4. **Escribir la configuración privada** en `~/.config/cevallos/` (modo 600), sin subirla a Git:
   - `server.env`: `APP_ENV=production`, `PUBLIC_API_ORIGIN`, `CORS_ORIGINS`, `JWT_SECRET`, `COOKIE_SECRET`, `SUPERADMIN_*`, `DB_*`, `REDIS_*`, `PAYMENT_CREDENTIALS_KEY`, y el correo: `EMAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER` y `SMTP_PASSWORD`;
   - `database.env` y `redis.env`, con las contraseñas de PostgreSQL y Redis;
   - `storefront.env`: `VENDURE_SHOP_API_URL`, `NEXT_PUBLIC_SITE_URL` y `REVALIDATION_SECRET`.
5. **Arrancar las bases de datos:** `docker compose -f deploy/production/compose.yml up -d` (PostgreSQL y Redis).
6. **Instalar los servicios:** copiar las unidades de `deploy/production/systemd/` a `/etc/systemd/system/` y activarlas.
7. **Configurar nginx:**
   - copiar `deploy/production/nginx.conf` (sitio interno) y `nginx-front.conf` (entrada pública);
   - apuntar el DNS a la IP del servidor;
   - ejecutar `sudo certbot --nginx -d marketplace-cevallos.com -d www.marketplace-cevallos.com`.
8. **Dar acceso a GitLab:**
   - autorizar la clave de despliegue en `~boxd/.ssh/authorized_keys`;
   - guardar la clave privada en la variable `DEPLOY_SSH_KEY`;
   - actualizar `deploy/production/known_hosts` y `DEPLOY_HOST` en `.gitlab-ci.yml`.
9. **Cargar los datos iniciales** (`pg_restore` e imágenes en `cevallos-shared/assets`) y hacer un merge a `main`, o ejecutar el pipeline desde GitLab.

### Operación diaria

```bash
ssh oracle-cevallos 'sudo systemctl status cevallos-api cevallos-worker cevallos-admission cevallos-storefront --no-pager'
ssh oracle-cevallos 'sudo journalctl -u cevallos-api -n 100 --no-pager'
```

- **Copias de la base de datos:** cada despliegue guarda un `pg_dump` en `/home/boxd/cevallos-backups` antes de activar la versión nueva.
- **Copias diarias:** se recomienda programar copias del volumen en Oracle.
- **Vuelta atrás:** si la activación falla, el script vuelve al release anterior. **No revierte migraciones.**

---

## Pruebas y comprobaciones

| Comando | Qué comprueba |
|---|---|
| `npm run build` | Arquitectura, entrada del dashboard y compilación del servidor y la tienda |
| `npm test -w storefront` | Pruebas de la tienda |
| `npm run check-types -w storefront` / `npm run lint -w storefront` | Tipos y ESLint de la tienda |
| `npm run check-types -w server` | Tipos del servidor |
| `npm run test:deployment` | `deploy.sh`, `ci-deploy.sh` y el verificador de entrega |
| `npm run spec:validate` | Estructura de todos los requisitos y cambios de OpenSpec |
| `npm run test:checkout-stock -w server` | Reserva de stock de punta a punta, con base y Redis aislados |
| `npm run test:reservation-performance -w server` | Latencia de admisión de reservas |

Las pruebas de integración del servidor usan una base y un prefijo de Redis **aislados** (`vendure_mq_test_*`, `mq-test-*`). Nunca se ejecutan sobre la base principal.

---

## Forma de trabajo: OpenSpec, Linear y GitLab

1. **Tarea en Linear:** cada cambio parte de una tarea `ECOMM-<n>`.
2. **Requisitos en OpenSpec:** el comportamiento se describe en `openspec/changes/ecomm-<n>-<descripción>/` (propuesta, diseño, tareas y deltas). Los cambios solo de documentación o herramientas usan `skip_specs: true`.
3. **Rama y merge request:** la rama se publica en GitLab con un merge request que enlaza la tarea. El CI valida y la revisión automática debe quedar resuelta.
4. **Archivo del cambio:** antes del merge, el cambio de OpenSpec se archiva y los requisitos se sincronizan en `openspec/specs/`.
5. **Despliegue:** el merge a `main` despliega en producción.
6. **Evidencia:** en Linear se registran el job, el SHA, la URL y `deployment.json`. Un merge o un estado automático de Linear **no** prueban la entrega.

Más detalle en [CONTRIBUTING.md](CONTRIBUTING.md) y en el [flujo de OpenSpec](openspec/README.md).

### Hitos recientes

| Tarea | Cambio |
|---|---|
| ECOMM-101 a 105 | Imágenes: normalización, carpeta por taller, Cloudinary propio de cada taller y cupo de 5 GB |
| ECOMM-104 | Dashboard de bodega usable en móvil |
| ECOMM-106 | La tienda se recarga sola tras un despliegue nuevo |
| ECOMM-107 y 108 | Acceso de bodeguero y despachador, y guardado de comprobantes |
| ECOMM-109 | Se retira la propiedad «Horma» del producto |
| ECOMM-110 | Se corrige el 502 de `/es`: los idiomas se declaran en los metadatos |
| ECOMM-111 | Producción trasladada de boxd a Oracle Cloud, con despliegue por SSH desde GitLab |
| ECOMM-112 | La ficha desactiva las opciones sin existencias |

---

## Documentación relacionada

| Documento | Contenido |
|---|---|
| [deploy/production/README.md](deploy/production/README.md) | Runbook de producción en Oracle Cloud |
| [deploy/MARKETPLACE.md](deploy/MARKETPLACE.md) | Redis, colas, reservas, cobros, PDF y Excel |
| [deploy/SECURITY.md](deploy/SECURITY.md) | Seguridad del despliegue |
| [docs/architecture.md](docs/architecture.md) | Arquitectura modular (RNF-08) y acoplamientos registrados |
| [docs/calzarte-brand.md](docs/calzarte-brand.md) · [docs/calzarte-catalog.md](docs/calzarte-catalog.md) | Marca y catálogo |
| [openspec/README.md](openspec/README.md) | Catálogo de requisitos y flujo de cambios |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Ramas, merge requests y validación |
