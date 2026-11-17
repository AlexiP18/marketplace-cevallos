import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {getProductWhatsappContacts} from './data';
import {ProductWhatsappButton} from './product-whatsapp';

/**
 * Pedir información del producto al taller por WhatsApp desde su ficha (ECOMM-91). Usa el mismo contacto que las
 * tarjetas del listado: si el taller oculta su WhatsApp o no tiene un celular válido, no se muestra.
 */
export async function ProductWhatsappContact({productId, productName, productSlug}: {productId: string; productName: string; productSlug: string}) {
    const contact = (await getProductWhatsappContacts([productId]))[productId];
    if (!contact) return null;
    const t = await getTranslations({locale: await getRouteLocale(), namespace: 'Workshops'});
    return <div className="mt-6 space-y-2 rounded-xl border bg-card p-4">
        <p className="text-sm font-medium">{t('productAskTitle', {workshop: contact.workshopName})}</p>
        <p className="text-xs text-muted-foreground">{t('productAskBody')}</p>
        <ProductWhatsappButton contact={contact} productName={productName} productSlug={productSlug} className="min-h-11"/>
    </div>;
}
