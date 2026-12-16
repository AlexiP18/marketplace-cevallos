import {
    dummyPaymentHandler,
    DefaultSchedulerPlugin,
    DefaultSearchPlugin,
    VendureConfig,
    LanguageCode,
    BcryptPasswordHashingStrategy,
    DefaultPasswordValidationStrategy,
    configureDefaultOrderProcess,
    defaultPaymentProcess,
    DefaultProductVariantPriceUpdateStrategy,
    DefaultGuestCheckoutStrategy,
} from '@vendure/core';
import { EmailPlugin, FileBasedTemplateLoader } from '@vendure/email-plugin';
import { AssetServerPlugin } from '@vendure/asset-server-plugin';
import { DashboardPlugin } from '@vendure/dashboard/plugin';
import { GraphiqlPlugin } from '@vendure/graphiql-plugin';
import { MultivendorPlugin } from './plugins/multivendor';
import { FootwearCatalogPlugin } from './plugins/footwear-catalog/footwear-catalog.plugin';
import { FootwearSearchStrategy } from './plugins/footwear-catalog/footwear-search.strategy';
import { LabelingPlugin } from './plugins/labeling/labeling.plugin';
import { StatisticsPlugin } from './plugins/statistics/statistics.plugin';
import { WarehousePlugin } from './plugins/warehouse/warehouse.plugin';
import { SecurityPlugin } from './plugins/security/security.plugin';
import { BullMQJobQueuePlugin } from '@vendure/job-queue-plugin/package/bullmq';
import { MarketplacePlugin } from './plugins/marketplace/marketplace.plugin';
import { ReviewsPlugin } from './plugins/reviews/reviews.plugin';
import { SupportPlugin } from './plugins/support/support.plugin';
import { ReputationPlugin } from './plugins/reputation/reputation.plugin';
import { CouponsPlugin } from './plugins/coupons/coupons.plugin';
import { CampaignsPlugin } from './plugins/campaigns/campaigns.plugin';
import { ShippingPlugin } from './plugins/shipping/shipping.plugin';
import { NotificationsPlugin } from './plugins/notifications/notifications.plugin';
import { calzarteEmailHandlers } from './plugins/notifications/email-handlers';
import { emailGlobals } from './plugins/notifications/email-format';
import { RgeEmailGenerator } from './plugins/notifications/rge-email-generator';
import { MarketplaceAllocationStrategy, MarketplaceSellerStrategy, marketplaceOrderProcess, marketplacePaymentProcess } from './plugins/marketplace/marketplace-strategies';
import { warehouseFulfillmentProcess } from './plugins/warehouse/warehouse-fulfillment-process';
import { WarehouseStockLocationStrategy } from './plugins/warehouse/warehouse-stock-location-strategy';
import { useLocationQuantitiesInStockMovements } from './plugins/warehouse/stock-movement-quantities';
import { createPayPalPaymentHandler, CredentialsCipher } from './plugins/payments';
import { ChannelAssetNamingStrategy } from './plugins/media/channel-asset-naming-strategy';
import { mediaStorageFactory } from './plugins/media/asset-storage';
import { MediaPlugin } from './plugins/media/media.plugin';
import { RASTER_MIME_TYPES } from './plugins/media/raster-image';
import 'dotenv/config';
import path from 'path';

// ECOMM-188: asientos de stock con la cantidad de cada percha (corrige Vendure 3.7.3); aplica al servidor y al Worker.
useLocationQuantitiesInStockMovements();

const IS_DEV = process.env.APP_ENV === 'dev';
const configuredOrigins = process.env.CORS_ORIGINS?.split(',').map(origin => origin.trim()).filter(Boolean) || [];
if (!IS_DEV && (configuredOrigins.some(origin => new URL(origin).protocol !== 'https:') || !configuredOrigins.length)) throw new Error('CORS_ORIGINS debe contener los orígenes HTTPS permitidos en producción.');
if (!IS_DEV && (!process.env.SUPERADMIN_PASSWORD || process.env.SUPERADMIN_PASSWORD === 'superadmin')) throw new Error('Configura una contraseña propia de superadministrador antes de iniciar producción.');
// PORT wins because hosting platforms inject it into the environment at runtime, and that
// must take precedence over any value baked into the .env file at scaffold time.
const serverPort = +process.env.PORT || +process.env.VENDURE_SERVER_PORT || 3000;
const redis = { host: process.env.REDIS_HOST || '127.0.0.1', port: Number(process.env.REDIS_PORT || 6479), password: process.env.REDIS_PASSWORD || undefined, maxRetriesPerRequest: null, enableAutoPipelining: true };
// Los productores de la API (colas y FlowProducer) fallan en un tiempo acotado si Redis no responde,
// en lugar de esperar indefinidamente con transacciones de PostgreSQL abiertas. Los Workers conservan `redis`.
const redisCommandTimeoutMs = Number(process.env.REDIS_COMMAND_TIMEOUT_MS || 5000);
if (!Number.isInteger(redisCommandTimeoutMs) || redisCommandTimeoutMs < 500 || redisCommandTimeoutMs > 60000) throw new Error('REDIS_COMMAND_TIMEOUT_MS debe ser un entero entre 500 y 60000.');
const redisProducer = { ...redis, maxRetriesPerRequest: 1, enableOfflineQueue: false, commandTimeout: redisCommandTimeoutMs };
const queuePrefix = process.env.REDIS_PREFIX || 'vendure-prueba';
export const marketplaceWorkerRole = (process.env.MARKETPLACE_WORKER_ROLE || 'all') as 'all'|'admission'|'general';
const privateFiles = process.env.PRIVATE_JOB_FILES_PATH || path.join(__dirname, '../static/private-jobs');
if (!IS_DEV && !redis.password) throw new Error('Configura REDIS_PASSWORD en producción.');
// Cifra el secreto de PayPal de cada taller. En producción, sin PAYMENT_CREDENTIALS_KEY el PayPal por taller
// queda deshabilitado (no se puede configurar ni ofrecer); en desarrollo se usa una clave fija local.
const paymentCredentials = process.env.PAYMENT_CREDENTIALS_KEY ? CredentialsCipher.fromSetting(process.env.PAYMENT_CREDENTIALS_KEY) : IS_DEV ? CredentialsCipher.forDevelopment() : undefined;

// Correos transaccionales (ECOMM-87). Con SMTP_HOST se envían por SMTP; sin él se guardan como archivos y se ven en
// /mailbox (solo desarrollo: nginx lo bloquea en producción). Los enlaces apuntan a la tienda y al dashboard públicos.
const smtpHost = process.env.SMTP_HOST?.trim();
if (smtpHost && !process.env.EMAIL_FROM?.trim()) throw new Error('Configura EMAIL_FROM (remitente verificado) para enviar correos por SMTP.');
const emailDelivery = smtpHost
    ? { transport: { type: 'smtp' as const, host: smtpHost, port: Number(process.env.SMTP_PORT || 587), secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || '' } : undefined } }
    : { devMode: true as const, outputPath: path.join(__dirname, '../static/email/test-emails'), route: 'mailbox' };
const publicApiOrigin = IS_DEV ? `http://localhost:${serverPort}` : process.env.PUBLIC_API_ORIGIN!;
// Auditoría S10: el modo de desarrollo apaga controles de producción y habilita el pago simulado. Si la configuración
// apunta a un origen público HTTPS, `APP_ENV=dev` es un error de configuración y el servidor no arranca.
const configuredPublicOrigin = (() => {
    if (!process.env.PUBLIC_API_ORIGIN) return null;
    try { return new URL(process.env.PUBLIC_API_ORIGIN); } catch { throw new Error('PUBLIC_API_ORIGIN no es una URL válida; usa el origen https de producción, sin barra final.'); }
})();
if (IS_DEV && configuredPublicOrigin?.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(configuredPublicOrigin.hostname)) {
    throw new Error('APP_ENV=dev no se permite con un PUBLIC_API_ORIGIN público: quita APP_ENV o usa el origen local.');
}
/** Carpeta raíz de las imágenes en la cuenta de Cloudinary de cada taller (ECOMM-103). El sistema guarda en disco (ECOMM-135). */
const cloudinaryFolder = process.env.CLOUDINARY_FOLDER || (IS_DEV ? 'calzarte-dev' : 'calzarte');

/** Cupo de imágenes de cada taller en el sistema (ECOMM-105): `WORKSHOP_IMAGE_QUOTA_GB`, por defecto 5 GB. */
const workshopImageQuotaGb = Number(process.env.WORKSHOP_IMAGE_QUOTA_GB || 5);
if (!Number.isFinite(workshopImageQuotaGb) || workshopImageQuotaGb <= 0) throw new Error('WORKSHOP_IMAGE_QUOTA_GB debe ser un número mayor que 0.');
const workshopImageQuotaBytes = Math.round(workshopImageQuotaGb * 1024 ** 3);

/** Lado mayor de las vistas previas de imágenes (ECOMM-101). */
export const PREVIEW_MAX_SIZE = 1600;

// En producción la tienda y la API comparten origen (deploy/production/nginx.conf).
const storefrontUrl = process.env.STOREFRONT_URL || (IS_DEV ? 'http://localhost:3001' : publicApiOrigin);
const emailTemplateVars = emailGlobals({
    fromAddress: process.env.EMAIL_FROM?.trim() || '"CalzArte" <no-reply@calzarte.local>',
    storefrontUrl,
    dashboardUrl: process.env.DASHBOARD_URL || `${publicApiOrigin}/dashboard`,
});

export const config: VendureConfig = {
    defaultLanguageCode: LanguageCode.es,
    apiOptions: {
        hostname: process.env.VENDURE_BIND_ADDRESS || (IS_DEV ? undefined : '127.0.0.1'),
        port: serverPort,
        adminApiPath: 'admin-api',
        shopApiPath: 'shop-api',
        trustProxy: IS_DEV ? false : 1,
        // Which browser origins may make credentialed requests to the Shop and Admin APIs.
        // In development only the local dashboard/storefront origins are allowed. In production set
        // CORS_ORIGINS to a comma-separated list of the origins you serve, for example
        // "https://example.com,https://admin.example.com". An unset value blocks all
        // cross-origin browser requests, which is the safe default.
        cors: {
            origin: configuredOrigins.length ? configuredOrigins : (IS_DEV ? ['http://localhost:5173', 'http://localhost:3001', 'http://localhost:3000'] : []),
            credentials: true,
        },
        csrfPrevention: true,
        // The following options are useful in development mode,
        // but are best turned off for production for security
        // reasons.
        ...(IS_DEV ? {
            adminApiDebug: true,
            shopApiDebug: true,
        } : {}),
    },
    // Auditoría S2: solo imágenes raster (MediaStorageStrategy además comprueba el contenido).
    assetOptions: { permittedFileTypes: RASTER_MIME_TYPES },
    authOptions: {
        tokenMethod: 'bearer',
        sessionDuration: '8h',
        // ECOMM-189: el enlace de verificación de una cuenta nueva vence a los 15 minutos. Vendure usa el mismo plazo para
        // restablecer la contraseña y para confirmar un cambio de correo.
        verificationTokenDuration: '15m',
        passwordHashingStrategy: new BcryptPasswordHashingStrategy(),
        passwordValidationStrategy: new DefaultPasswordValidationStrategy({ minLength: 8, maxLength: 72 }),
        superadminCredentials: {
            identifier: process.env.SUPERADMIN_USERNAME,
            password: process.env.SUPERADMIN_PASSWORD,
        },
    },
    dbConnectionOptions: {
        type: 'postgres',
        // See the README.md "Migrations" section for an explanation of
        // the `synchronize` and `migrations` options.
        synchronize: false,
        migrations: [path.join(__dirname, './migrations/*.+(js|ts)')],
        logging: false,
        database: process.env.DB_NAME,
        schema: process.env.DB_SCHEMA,
        host: process.env.DB_HOST,
        port: +process.env.DB_PORT,
        username: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        // Auditoría P6 (ECOMM-129): pool explícito por proceso (API, Worker y admisión). Los límites de tiempo son opcionales
        // y por proceso: esta configuración la comparten la API, el Worker (PDF, Excel) y las migraciones, que pueden tardar
        // más que una petición. Se recomienda ponerlos solo en el servicio de la API (ver deploy/production/README.md).
        extra: {
            max: Number(process.env.DB_POOL_MAX) || 10,
            ...(Number(process.env.DB_STATEMENT_TIMEOUT_MS) > 0 ? { statement_timeout: Number(process.env.DB_STATEMENT_TIMEOUT_MS) } : {}),
            ...(Number(process.env.DB_IDLE_TX_TIMEOUT_MS) > 0 ? { idle_in_transaction_session_timeout: Number(process.env.DB_IDLE_TX_TIMEOUT_MS) } : {}),
        },
    },
    paymentOptions: {
        paymentMethodHandlers: [...(IS_DEV ? [dummyPaymentHandler] : []), createPayPalPaymentHandler({ allowSimulation: IS_DEV })],
        process: [defaultPaymentProcess, marketplacePaymentProcess],
    },
    catalogOptions: {
        stockLocationStrategy: new WarehouseStockLocationStrategy(),
        productVariantPriceUpdateStrategy: new DefaultProductVariantPriceUpdateStrategy({ syncPricesAcrossChannels: true }),
    },
    orderOptions: {
        orderSellerStrategy: new MarketplaceSellerStrategy(),
        stockAllocationStrategy: new MarketplaceAllocationStrategy(),
        process: [configureDefaultOrderProcess({ arrangingPaymentRequiresStock: false }), marketplaceOrderProcess],
        // ECOMM-69: solo compran clientes registrados. Sin sesión, setCustomerForOrder devuelve GuestCheckoutError y
        // el pedido no tiene cliente, que es requisito para reservar stock (CheckoutStockService) y para pagar.
        guestCheckoutStrategy: new DefaultGuestCheckoutStrategy({ allowGuestCheckouts: false, allowGuestCheckoutForRegisteredCustomers: false }),
    },
    shippingOptions: {
        customFulfillmentProcess: [warehouseFulfillmentProcess],
    },

    plugins: [
        SecurityPlugin.init({ secret: process.env.JWT_SECRET || '', production: !IS_DEV, publicOrigin: process.env.PUBLIC_API_ORIGIN, rateLimitRedis: { host: redis.host, port: redis.port, password: redis.password, prefix: queuePrefix } }),
        // Auditoría S13: el IDE de GraphQL solo en desarrollo.
        ...(IS_DEV ? [GraphiqlPlugin.init()] : []),
        AssetServerPlugin.init({
            route: 'assets',
            assetUploadDir: path.join(__dirname, '../static/assets'),
            // For local dev, the correct value for assetUrlPrefix should
            // be guessed correctly, but for production it will usually need
            // to be set manually to match your production url.
            assetUrlPrefix: process.env.ASSET_URL_PREFIX || `${IS_DEV ? `http://localhost:${serverPort}` : process.env.PUBLIC_API_ORIGIN}/assets/`,
            // ECOMM-101: sin estos valores el plugin pasa `undefined` a SharpAssetPreviewStrategy y anula su límite de
            // 1600 px; las vistas previas quedaban del tamaño del original (una foto de celular: 4160×3120 y 2 MB).
            previewMaxWidth: PREVIEW_MAX_SIZE,
            previewMaxHeight: PREVIEW_MAX_SIZE,
            // ECOMM-102: carpeta por taller; originales reducidos y sin metadatos. ECOMM-135: en disco; Cloudinary solo
            // en la cuenta propia de cada taller.
            namingStrategy: new ChannelAssetNamingStrategy(),
            storageStrategyFactory: mediaStorageFactory({ legacyCloudinaryUrl: process.env.CLOUDINARY_URL }),
        }),
        DefaultSchedulerPlugin.init(),
        BullMQJobQueuePlugin.init({ connection: redis, concurrency: 1, queueOptions: { prefix: queuePrefix }, workerOptions: { prefix: queuePrefix } }),
        DefaultSearchPlugin.init({ bufferUpdates: false, indexStockStatus: true, searchStrategy: new FootwearSearchStrategy() }),
        EmailPlugin.init({
            ...emailDelivery,
            handlers: calzarteEmailHandlers,
            emailGenerator: new RgeEmailGenerator(),
            templateLoader: new FileBasedTemplateLoader(path.join(__dirname, '../static/email/templates')),
            globalTemplateVars: emailTemplateVars,
        }),
        DashboardPlugin.init({
            route: 'dashboard',
            // ECOMM-188: con un Vite de desarrollo en 5173 el plugin le reenvía /dashboard. El stack E2E local fija otro
            // puerto sin servidor para servir el build compilado, como en producción.
            viteDevServerPort: Number(process.env.DASHBOARD_VITE_PORT) || undefined,
            appDir: IS_DEV
                ? path.join(__dirname, '../dist/dashboard')
                : path.join(__dirname, 'dashboard'),
        }),
        FootwearCatalogPlugin,
        MultivendorPlugin.init({
            autoApproveSellers: false,
        }),
        LabelingPlugin.init({ privateFiles, storefrontUrl }),
        MediaPlugin.init({ folder: cloudinaryFolder, credentials: paymentCredentials, workshopQuotaBytes: workshopImageQuotaBytes }),
        StatisticsPlugin.init({ privateFiles }),
        WarehousePlugin,
        ReviewsPlugin,
        SupportPlugin,
        // ECOMM-152: después de multivendedor, del que usa el perfil de taller.
        ReputationPlugin,
        // ECOMM-157: cupones del taller; el checkout del marketplace los aplica.
        CouponsPlugin,
        ShippingPlugin,
        // ECOMM-235: campañas de temporada; usan el desglose del envío y la estrategia del marketplace las reparte al reservar.
        CampaignsPlugin,
        NotificationsPlugin,
        MarketplacePlugin.init({ workerRole: marketplaceWorkerRole, redis, redisProducer, privateFiles, apiOrigin: publicApiOrigin, queuePrefix, reservationTtlMinutes: Number(process.env.RESERVATION_TTL_MINUTES || 45), paymentCredentials }),
    ],
};
