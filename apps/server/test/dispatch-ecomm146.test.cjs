const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const { isPicked, sectionFor, sortReadyToShip } = require('../src/plugins/warehouse/dashboard/dispatch-tabs');
const { validateDispatchDocument, DISPATCH_DOCUMENT_LABELS } = require('../src/plugins/warehouse/services/dispatch-document');
const { MarketplaceShippingService } = require('../src/plugins/shipping/services/marketplace-shipping.service');
const { ShippingCarrier } = require('../src/plugins/shipping/entities/shipping-carrier.entity');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const order = (code, picking, reviewedAt) => ({ code, state: 'PaymentSettled', operation: { status: 'APPROVED', reviewedAt }, picking });

test('ECOMM-146: «Por despachar» pone primero lo alistado, en el orden en que se terminó', () => {
    const list = [
        order('SIN', { scanned: 0, total: 2, completedAt: null }, '2026-11-27T10:00:00Z'),
        order('TARDE', { scanned: 1, total: 1, completedAt: '2026-11-27T12:00:00Z' }, '2026-11-27T09:00:00Z'),
        order('MEDIO', { scanned: 1, total: 3, completedAt: null }, '2026-11-27T08:00:00Z'),
        order('TEMPRANO', { scanned: 2, total: 2, completedAt: '2026-11-27T11:00:00Z' }, '2026-11-27T11:30:00Z'),
    ];
    assert.deepEqual(sortReadyToShip(list).map(item => item.code), ['TEMPRANO', 'TARDE', 'MEDIO', 'SIN']);
    assert.equal(isPicked(list[1]), true);
    assert.equal(isPicked(list[2]), false);
    assert.equal(isPicked({ state: 'PaymentSettled', operation: {} }), false, 'sin datos de alistamiento');
});

test('ECOMM-146: un enlace abre el pedido en su sección y pestaña', () => {
    assert.deepEqual(sectionFor({ state: 'ArrangingPayment', operation: { status: 'PENDING' } }), { view: 'review', tab: 'PENDING' });
    assert.deepEqual(sectionFor({ state: 'PaymentSettled', operation: { status: 'APPROVED' } }), { view: 'dispatch', tab: 'READY' }, 'pago confirmado va a Despacho');
    assert.deepEqual(sectionFor({ state: 'Shipped', operation: { status: 'APPROVED', delivery: { date: '2026-11-27' } } }), { view: 'dispatch', tab: 'SHIPPED' });
    assert.deepEqual(sectionFor({ state: 'Cancelled', operation: { status: 'REJECTED' } }), { view: 'review', tab: 'CANCELLED' });
    assert.equal(sectionFor({ state: 'Cancelled', operation: {} }), null);
});

test('ECOMM-146: la guía de envío se adjunta como PDF o imagen', () => {
    const pdf = `data:application/pdf;base64,${Buffer.from('%PDF-1.4\n%fin').toString('base64')}`;
    const xml = `data:application/xml;base64,${Buffer.from('<?xml version="1.0"?><factura/>').toString('base64')}`;
    assert.equal(DISPATCH_DOCUMENT_LABELS.GUIA_ENVIO, 'Guía de envío');
    assert.equal(validateDispatchDocument({ kind: 'GUIA_ENVIO', fileName: 'guia-servientrega.pdf', file: pdf }).mimeType, 'application/pdf');
    assert.throws(() => validateDispatchDocument({ kind: 'GUIA_ENVIO', fileName: 'guia.xml', file: xml }), /La guía de envío debe ser un PDF, PNG o JPG\./);
    assert.throws(() => validateDispatchDocument({ kind: 'OTRO', fileName: 'g.pdf', file: pdf }), /guía de remisión, guía de envío o factura electrónica/);
    assert.match(read('src/migrations/1791779400000-dispatch-shipping-guide.ts'), /CHECK \("kind" IN \('GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'\)\)/);
});

test('ECOMM-146: Envíos del almacén devuelve la lista base con «offered» (no nulo)', async () => {
    const carrier = (id, active, kind = 'COURIER') => Object.assign(new ShippingCarrier(), { id, active, kind, name: `T${id}`, channelId: null, baseCarrierId: null, rates: [] });
    const base = [carrier(1, true), carrier(2, false), carrier(3, true, 'OWN_DELIVERY')];
    const own = [Object.assign(new ShippingCarrier(), { id: 9, channelId: 4, baseCarrierId: 1, active: false, rates: [] })];
    const repo = entity => ({
        SellerProfile: { findOne: async () => ({ id: 7, allowsCombinedShipping: true }) },
        WarehouseShippingSettings: { findOne: async () => null },
        ShippingCarrier: { find: async ({ where }) => (where.channelId === 4 ? own : base) },
    })[entity.name];
    const service = new MarketplaceShippingService({ getRepository: (_ctx, entity) => repo(entity) }, {}, {}, {});
    const result = await service.overview({ channelId: 4, channel: { code: 'taller' } });
    assert.deepEqual(result.baseCarriers.map(item => [item.id, item.offered, item.customRates]), [[1, true, false], [2, false, false], [3, true, false]]);
    assert.deepEqual(result.carriers.map(item => [item.id, item.offered]), [[1, false], [3, true]], 'la preferencia del almacén se conserva');
    assert.equal(base[0].offered, undefined, 'no se modifica la lista base cargada');
});

test('ECOMM-146: rechazo en dos pasos, aviso al despachar y chip «Listo»', () => {
    const page = read('src/plugins/warehouse/dashboard/dispatch-page.tsx');
    // ECOMM-164: dos rechazos (retener o liberar la reserva); el motivo sigue apareciendo solo al elegir uno.
    assert.match(page, /: setRejecting\(option\.mode\)\}>/);
    assert.match(page, /\{rejecting && <div className=\{`flex flex-wrap items-end gap-3 rounded-md p-3 \$\{rejecting === 'release' \? 'bg-destructive\/5' : 'bg-amber-50 dark:bg-amber-950\/30'\}`\} data-reject-reason=\{rejecting\}>/, 'el motivo solo aparece al elegir rechazar');
    assert.match(page, /toast\.success\(`Pedido \$\{order\.code\} despachado correctamente`/);
    assert.match(page, /onDispatched=\{\(\) => \{ setTab\('SHIPPED'\); setSelected\(order\.id\); \}\}/);
    assert.match(page, /<Badge className="bg-emerald-700 text-white hover:bg-emerald-700" data-picked>Listo<\/Badge>/);
    assert.match(page, /const DOCUMENT_KINDS = \['GUIA_REMISION', 'GUIA_ENVIO', 'FACTURA'\] as const;/);
    assert.match(page, /useRouterState\(\{ select: state => state\.location\.searchStr \}\)/, 'sigue ?pedido= con la página abierta');
});
