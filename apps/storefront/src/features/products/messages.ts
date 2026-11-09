import type {MessageLoaders} from '@/platform/i18n/messages';

export const productsMessageLoaders: MessageLoaders = {
    es: () => import('./messages/es.json'),
    en: () => import('./messages/en.json'),
    de: () => import('./messages/de.json'),
};
