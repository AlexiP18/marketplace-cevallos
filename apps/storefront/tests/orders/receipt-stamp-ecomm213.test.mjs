import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');

test('ECOMM-213: el resumen de la compra, el pedido y la confirmación son recibos con el código del pedido', () => {
    for (const file of ['features/checkout/routes/order-summary.tsx', 'features/account/routes/orders/[code]/order-detail.tsx', 'features/orders/routes/order-confirmation.tsx']) {
        const source = read(file);
        assert.match(source, /<Receipt\b/, file);
        assert.match(source, /<ReceiptBarcode code=\{order\.code\}/, file);
    }
    const receipt = read('components/ui/receipt.tsx');
    assert.match(receipt, /<span aria-hidden="true" className="flex h-7/, 'las barras son decorativas');
    assert.match(receipt, /text-muted-foreground">\{code\}<\/span>/, 'el código se lee como texto');
});

test('ECOMM-213: el sello dice el estado con texto y se estampa otra vez solo cuando cambia', () => {
    const stamp = read('components/ui/ink-stamp.tsx');
    assert.match(stamp, /<span className="sr-only">\{label\}<\/span>/);
    assert.match(stamp, /slams=\{slamOnMount \|\| stampKey !== firstKey\}/);
    const progress = read('features/orders/order-progress.tsx');
    assert.match(progress, /role="status" aria-live="polite" data-order-stage=\{stage\}><InkStamp label=\{t\(stage\)\}/);
    assert.match(progress, /<StageBadge stage=\{item\.stage\}\/>/, 'cada taller conserva su insignia');
});

test('ECOMM-213: el sobre aparece donde se avisa el envío de un correo y no se repite solo', () => {
    for (const file of ['features/authentication/routes/verify-pending/page.tsx', 'features/authentication/routes/forgot-password/forgot-password-form.tsx', 'features/authentication/routes/verify/resend-verification.tsx']) assert.match(read(file), /<Envelope\b/, file);
    const envelope = read('components/ui/envelope.tsx');
    assert.match(envelope, /useInView\(frame, \{once: true\}\)/);
    assert.doesNotMatch(envelope, /setInterval|repeat: Infinity/);
});

test('ECOMM-213: el carrito dice si el total incluye el envío y no promete envío gratis', () => {
    const drawer = read('features/catalog/cart-drawer.tsx');
    assert.match(drawer, /order\.shippingLines\.length\s+\? t\("cartShippingIncluded"[^]*?: t\("cartShippingLater"\)/);
    assert.match(read('features/catalog/actions.ts'), /shippingWithTax shippingLines\{id\}/);
    const {Catalog} = JSON.parse(read('features/catalog/messages/es.json'));
    assert.doesNotMatch(Catalog.cartShippingLater, /gratis/);
});

test('ECOMM-213: las estrellas siguen siendo un grupo de opciones del 1 al 5', () => {
    const rating = read('features/reviews/star-rating.tsx');
    assert.match(rating, /const STARS = \[1, 2, 3, 4, 5\];/);
    assert.match(rating, /<input type="radio" name=\{name\} value=\{star\}/);
    assert.match(rating, /t\('ratingOption', \{rating: star\}\)/);
});
