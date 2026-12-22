import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {entriesWith, ORDER_GROUPS, orderGroup, orderNumberOf, pageOf} from '../../src/features/account/order-index.mjs';

const read = path => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
const entry = (number, code, ...outcomes) => ({id: String(number), number, code, workshops: outcomes.map((outcome, i) => ({orderCode: `${code}-${i}`, name: 'Taller', pairs: 1, outcome}))});
const index = [entry(4, 'D', 'PENDING'), entry(3, 'C', 'CONFIRMED', 'WORKSHOP', 'CUSTOMER'), entry(2, 'B', 'CUSTOMER'), entry(1, 'A', 'CONFIRMED')];
const locales = ['es', 'en', 'de'];
const messages = (feature, locale) => JSON.parse(read(`features/${feature}/messages/${locale}.json`));

test('ECOMM-247: una compra de varios talleres está en el grupo de cada uno', () => {
    const numbers = id => entriesWith(index, orderGroup(id)?.outcome).map(item => item.number);
    assert.deepEqual(numbers('confirmados'), [3, 1]);
    assert.deepEqual(numbers('pendientes'), [4]);
    assert.deepEqual(numbers('cancelados-taller'), [3]);
    assert.deepEqual(numbers('cancelados-mios'), [3, 2]);
    assert.deepEqual(numbers(undefined), [4, 3, 2, 1], 'sin grupo, todos');
    assert.equal(orderGroup('otro'), null);
    assert.equal(orderGroup(['confirmados', 'pendientes']), null);
});

test('ECOMM-247: la página pedida queda dentro de las que hay', () => {
    assert.deepEqual(pageOf(index, undefined, 3), {current: 1, totalPages: 2, items: index.slice(0, 3)});
    assert.deepEqual(pageOf(index, '9', 3), {current: 2, totalPages: 2, items: index.slice(3)});
    for (const page of ['0', '-2', 'x']) assert.equal(pageOf(index, page, 3).current, 1, page);
    assert.deepEqual(pageOf([], '1', 3), {current: 1, totalPages: 1, items: []});
});

test('ECOMM-247: el número de orden se encuentra por el código de la compra o el de un taller', () => {
    assert.equal(orderNumberOf(index, 'C'), 3);
    assert.equal(orderNumberOf(index, 'C-1'), 3);
    assert.equal(orderNumberOf(index, 'Z'), null);
});

test('ECOMM-247: la cabecera destaca el número y avisa el rechazo en la fila de su taller', () => {
    const detail = read('features/account/routes/orders/[code]/order-detail.tsx');
    assert.match(detail, /<h1 className="text-4xl [^"]*">\{t\('orderNumbered', \{number: orderNumber\}\)\}<\/h1>/);
    assert.match(detail, /data-order-code/);
    const progress = read('features/orders/order-progress.tsx');
    assert.equal(progress.match(/data-proof-rejected /g).length, 1);
    const row = progress.slice(progress.indexOf('function WorkshopRow'), progress.indexOf('export function OrderProgressBadge'));
    assert.match(row, /item\.rejection && <Tooltip[^]*data-proof-rejected aria-label=/);
    assert.match(row, /reservation\?\.status === 'EXPIRED' \? tReservation\('expired'\)/);
    assert.match(row, /tabIndex=\{0\}/, 'el texto del estado se lee también con el teclado');
});

test('ECOMM-247: los contactos del rechazo son íconos con nombre', () => {
    const progress = read('features/orders/order-progress.tsx');
    const contacts = progress.slice(progress.indexOf('data-rejection-contacts'), progress.indexOf('ECOMM-173: si el pago'));
    assert.equal(contacts.match(/<Tooltip content=/g).length, 4);
    assert.equal(contacts.match(/aria-label=/g).length, 4);
});

test('ECOMM-247: «Agregar dirección» desplaza solo los campos', () => {
    assert.match(read('features/account/routes/addresses/addresses-client.tsx'), /<DialogContent className="flex max-h-\[calc\(100dvh-2rem\)\] flex-col [^"]*overflow-hidden/);
    const form = read('features/account/routes/addresses/address-form.tsx');
    assert.match(form, /min-h-0 flex-1 overflow-y-auto [^"]*" data-dialog-body/);
    assert.match(form, /shrink-0 [^"]*border-t[^"]*" data-dialog-footer/);
});

test('ECOMM-247: textos en los tres idiomas', () => {
    for (const locale of locales) {
        const {Account} = messages('account', locale);
        for (const {id, outcome} of ORDER_GROUPS) assert.ok(Account.orderGroups[id] && Account.orderGroupHints[id] && Account.orderOutcome[outcome], `${locale}.${id}`);
        assert.ok(messages('orders', locale).OrderProgress.rejectedOpen, locale);
    }
    assert.equal(messages('account', 'es').Account.orderNumber, '# de orden');
    assert.equal(messages('account', 'es').Account.communityTurnWhatsapp, 'Escribir a {workshop}');
});
