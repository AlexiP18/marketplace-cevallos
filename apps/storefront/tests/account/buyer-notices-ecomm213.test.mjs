import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {buyerNotices, dismissedKey, parseDismissed} from '../../src/features/account/buyer-notices.mjs';

const read = (path) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-13T12:00:00Z');
const order = (code, updatedAt, workshops) => ({code, updatedAt, marketplaceProgress: {stage: 'PICKING', workshops}});

test('ECOMM-213: un aviso por pedido de taller con su avance actual, del más reciente al más antiguo', () => {
    const notices = buyerNotices([
        order('P1', '2026-12-12T10:00:00Z', [{orderCode: 'A1', workshop: 'Wonderland', stage: 'SHIPPED'}, {orderCode: 'A2', workshop: 'Rossy', stage: 'PAYMENT_APPROVED', approvedAt: '2026-12-13T09:00:00Z'}]),
        order('P0', '2026-11-20T10:00:00Z', [{orderCode: 'Z1', workshop: 'Nike', stage: 'DELIVERED'}]),
    ], [], NOW);
    assert.deepEqual(notices.map(item => [item.id, item.tone, item.parentCode, item.at]), [
        ['A2:PAYMENT_APPROVED', 'success', 'P1', '2026-12-13T09:00:00Z'],
        ['A1:SHIPPED', 'info', 'P1', null],
    ], 'un pedido sin movimiento en 14 días no es noticia, y sin hora conocida no se inventa');
});

test('ECOMM-213: el pago pendiente va una vez por pedido y el comprobante en revisión no se avisa', () => {
    const notices = buyerNotices([order('P2', '2026-12-13T10:00:00Z', [
        {orderCode: 'B1', workshop: 'Wonderland', stage: 'PENDING_PAYMENT'}, {orderCode: 'B2', workshop: 'Rossy', stage: 'PENDING_PAYMENT'}, {orderCode: 'B3', workshop: 'GUSMAR', stage: 'PAYMENT_REVIEW'},
    ])], [], NOW);
    assert.deepEqual(notices.map(item => [item.id, item.workshop]), [['P2:PENDING_PAYMENT', 'Wonderland, Rossy']]);
});

test('ECOMM-213: el rechazo lleva su motivo y solo avisan los strikes vigentes', () => {
    const notices = buyerNotices([order('P3', '2026-12-10T10:00:00Z', [
        {orderCode: 'C1', workshop: 'Rossy', stage: 'CANCELLED', rejection: {reason: 'Monto distinto', reviewedAt: '2026-12-10T09:00:00Z'}}, {orderCode: 'C2', workshop: 'Nike', stage: 'CANCELLED', rejection: null},
    ])], [
        {id: '7', createdAt: '2026-12-11T10:00:00Z', reason: 'No retiró', status: 'ACTIVE', orderCode: 'C1', workshopName: 'Rossy'},
        {id: '8', createdAt: '2026-12-11T10:00:00Z', reason: 'x', status: 'REVOKED', orderCode: null, workshopName: 'Rossy'},
    ], NOW);
    assert.deepEqual(notices.map(item => [item.id, item.kind, item.reason]), [['strike:7', 'STRIKE', 'No retiró'], ['C2:CANCELLED', 'CANCELLED', ''], ['C1:REJECTED', 'REJECTED', 'Monto distinto']]);
    assert.deepEqual(buyerNotices(undefined, undefined, NOW), []);
});

test('ECOMM-213: lo descartado se guarda por cuenta y un valor dañado no rompe la campana', () => {
    assert.equal(dismissedKey('57'), 'calzarte:notices-dismissed:57');
    assert.equal(dismissedKey(null), null);
    assert.deepEqual([parseDismissed(null), parseDismissed('{'), parseDismissed('{"a":1}'), parseDismissed('["x",3]')], [[], [], [], ['x']]);
});

test('ECOMM-213: la campana solo consulta con sesión y cada tipo de aviso tiene textos y enlace', () => {
    const bell = read('features/account/buyer-notices-bell.tsx');
    assert.match(bell, /enabled: signedIn, refetchInterval: POLL_MS/);
    assert.match(bell, /if \(!signedIn\) return null;/);
    assert.match(read('site/navigation/navbar.tsx'), /<BuyerNoticesBell\/>/);
    for (const locale of ['es', 'en', 'de']) {
        const {BuyerNotices} = JSON.parse(read(`features/account/messages/${locale}.json`));
        for (const kind of ['PENDING_PAYMENT', 'PAYMENT_APPROVED', 'PICKING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REJECTED', 'STRIKE']) assert.ok(BuyerNotices[kind].title && BuyerNotices[kind].body, `${locale}.${kind}`);
    }
});
