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
            // Imágenes de productos y logos en el CDN de Cloudinary (ECOMM-102). Con CLOUDINARY_CLOUD_NAME
            // solo se aceptan las de la cuenta del marketplace.
            {
                protocol: 'https',
                hostname: 'res.cloudinary.com',
                pathname: process.env.CLOUDINARY_CLOUD_NAME ? `/${process.env.CLOUDINARY_CLOUD_NAME}/**` : '/**',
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
