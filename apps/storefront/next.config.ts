import {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/site/i18n/request.ts');

/**
 * Auditoría S9 / ECOMM-176: en producción, solo scripts propios y del SDK de PayPal (el único externo, en el pago). Un
 * script inyectado desde otro dominio no se carga. Se mantiene 'unsafe-inline' porque Next.js inserta scripts en línea
 * y un nonce obligaría a renderizar todo en cada petición (sin la caché de componentes). En desarrollo, React necesita
 * `eval`, así que no se restringe.
 */
export function contentSecurityPolicy(production: boolean) {
    const base = "object-src 'none'; base-uri 'self'; frame-ancestors 'self'";
    return production ? `${base}; script-src 'self' 'unsafe-inline' https://*.paypal.com https://*.paypalobjects.com` : base;
}

const nextConfig: NextConfig = {
    cacheComponents: true,
    serverExternalPackages: ['isomorphic-dompurify'],
    async headers() {
        return [{ source: '/:path*', headers: [
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
            { key: 'Content-Security-Policy', value: contentSecurityPolicy(process.env.NODE_ENV === 'production') },
            ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
        ] }];
    },
    images: {
        // This is necessary to display images from your local Vendure instance
        // ECOMM-188: el stack E2E local (`npm run test:e2e`) sirve las fotos desde la API en 127.0.0.1; solo ese
        // ejecutor define STOREFRONT_ALLOW_LOCAL_IMAGES. En producción las fotos vienen del dominio público.
        dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production' || process.env.STOREFRONT_ALLOW_LOCAL_IMAGES === '1',
        remotePatterns: [
            ...(process.env.VENDURE_SHOP_API_URL
                ? [new URL('/assets/**', process.env.VENDURE_SHOP_API_URL)]
                : []),
            // Fotos en el CDN de Cloudinary (ECOMM-102/103). Cada taller puede usar su propia cuenta, y sus nombres no se
            // conocen al compilar: se acepta cualquier cuenta, pero solo la ruta de entrega de imágenes.
            {
                protocol: 'https',
                hostname: 'res.cloudinary.com',
                pathname: '/*/image/upload/**',
            },
            {
                hostname: 'readonlydemo.vendure.io',
            },
            {
                hostname: 'demo.vendure.io'
            },
            {
                hostname: 'localhost'
            }
        ],
    }
};

export default withNextIntl(nextConfig);
