import type {MetadataRoute} from 'next';
import {buildCanonicalUrl} from '@/config/metadata';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: [
                    '/api/',
                    '/*/cart',
                    '/*/checkout',
                    '/*/account',
                    '/*/order-confirmation',
                    '/*/sign-in',
                    '/*/register',
                    '/*/verify',
                    '/*/verify-pending',
                    '/*/forgot-password',
                    '/*/reset-password',
                    '/*/storefront/catalogo',
                ],
            },
        ],
        sitemap: buildCanonicalUrl('/sitemap.xml'),
    };
}
