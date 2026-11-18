import {NextConfig} from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/site/i18n/request.ts');

const nextConfig: NextConfig = {
    cacheComponents: true,
    serverExternalPackages: ['isomorphic-dompurify'],
    async headers() {
        return [{ source: '/:path*', headers: [
            { key: 'X-Content-Type-Options', value: 'nosniff' },
            { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
            { key: 'Content-Security-Policy', value: "object-src 'none'; base-uri 'self'; frame-ancestors 'self'" },
            ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] : []),
        ] }];
    },
    images: {
        // This is necessary to display images from your local Vendure instance
        dangerouslyAllowLocalIP: process.env.NODE_ENV !== 'production',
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
