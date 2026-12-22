import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {favoriteSummary, sizesLabel} from '../../src/features/shopping/favorites-model.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-140: con el comprobante en revisión o aprobado, no se ofrecen los medios de pago', () => {
    const panel = read('features/checkout/routes/steps/manual-payment-panel.tsx');
    assert.match(panel, /const showOptions = canSend;/);
    assert.match(panel, /\{showOptions && options\.length > 0 && \(/);
    assert.match(panel, /\{whatsapp && showOptions && \(/);
    assert.match(panel, /if \(variant === "order" && done && items\.length\) return <OrderPaymentStatus/);
    assert.match(panel, /if \(variant === "order" && \(instructions\.error \|\| !instructions\.data\?\.instructions\)\) return null;/, 'sin «La reserva no está vigente» en Mis pedidos');
});

test('ECOMM-140: el detalle del pedido no repite avisos de pago y muestra tarjetas con íconos', () => {
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.doesNotMatch(detail, /paymentSentTitle/, 'el aviso «Recibimos tu pago» lo decide el estado del pago');
    assert.match(detail, /\{awaitingPayment && <>[^<]*<ReservationFloatingTimer/, 'ECOMM-247: el plazo de cada taller pasó a su fila de la cabecera');
    for (const card of ['shipping-address', 'billing-address', 'shipping-method', 'payment']) assert.match(detail, new RegExp(`testId="${card}"`));
    assert.match(detail, /grid-cols-\[4\.5rem_minmax\(0,1fr\)\] gap-x-4 gap-y-2 py-4/, 'las líneas no se desbordan');
    assert.match(read('features/account/graphql.ts'), /marketplaceShippingDetails \{ channelId workshop carrier kind logo \{ preview \} price community consolidator consolidatorWhatsapp \}/, 'ECOMM-160: con el WhatsApp del taller de turno');
    for (const locale of ['es', 'en', 'de']) {
        const {Account} = JSON.parse(read(`features/account/messages/${locale}.json`));
        assert.ok(Account.paymentStates.Settled && Account.paymentMethods['transferencia-validada'] && Account.sameAsShipping, locale);
        const {Checkout} = JSON.parse(read(`features/checkout/messages/${locale}.json`));
        assert.ok(Checkout.orderPaidTitle && Checkout.orderReviewTitle && Checkout.statusInReview, locale);
    }
});

test('ECOMM-140: favoritos con foto, precio, taller, disponibilidad y tallas', () => {
    const variant = (price, stock, size) => ({priceWithTax: price, currencyCode: 'USD', stockLevel: stock, options: [{name: size, group: {code: 'calzado-talla-adulto'}}, {name: 'Negro', group: {code: 'calzado-color'}}]});
    const summary = favoriteSummary({id: '1', name: 'Samba', slug: 'samba', featuredAsset: {preview: 'https://x/samba.webp'},
        variants: [variant(4500, 'IN_STOCK', '39'), variant(4800, 'LOW_STOCK', '38'), variant(5000, 'OUT_OF_STOCK', '41'), variant(4500, 'IN_STOCK', '40')]}, {workshopName: 'Wonderland', workshopSlug: 'wonderland'});
    assert.deepEqual(summary, {image: 'https://x/samba.webp', priceMin: 4500, priceMax: 4800, currencyCode: 'USD', inStock: true, sizes: ['38', '39', '40'], workshopName: 'Wonderland', workshopSlug: 'wonderland'});
    assert.equal(sizesLabel(summary.sizes), '38–40');
    assert.equal(sizesLabel(['36', '40']), '36, 40');
    const soldOut = favoriteSummary({id: '2', name: 'X', slug: 'x', featuredAsset: null, variants: [variant(3000, 'OUT_OF_STOCK', '37')]}, null);
    assert.deepEqual([soldOut.inStock, soldOut.priceMin, soldOut.sizes, soldOut.image], [false, 3000, [], null]);
    const widgets = read('features/shopping/widgets.tsx');
    assert.match(widgets, /<ProductThumbnail src=\{detail\?\.image \?\? product\.image\} name=\{product\.name\} size="lg"\/>/);
    assert.match(widgets, /getFavoriteDetails\(key\.split\(','\)\)/);
});
