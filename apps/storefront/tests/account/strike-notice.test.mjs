import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appealHref, freshStrikes, nextSeen, strikeSeenKey} from '../../src/features/account/strike-notice-model.mjs';

const strike = (id, status = 'ACTIVE', orderCode = 'K1PYE98JWDAS6F66') => ({id: String(id), createdAt: '2026-12-04T10:00:00Z', categoryLabel: 'No pagó', reason: 'Reservó y no pagó', status, orderCode, workshopName: 'Wonderland'});

test('revisión 2026-12-04: el aviso de strike es por cuenta y solo de strikes vigentes nuevos', () => {
    assert.equal(strikeSeenKey('12'), 'cevallos.strike-notice.v1.12');
    assert.equal(strikeSeenKey(null), null, 'sin sesión no hay aviso');
    assert.equal(strikeSeenKey('../x'), null);
    const list = [strike(9), strike(4), strike(7, 'ANNULLED')];
    assert.deepEqual(freshStrikes(list, null).map(item => item.id), ['4', '9'], 'la primera vez, todos los vigentes, del más antiguo al más reciente');
    assert.deepEqual(freshStrikes(list, '4').map(item => item.id), ['9']);
    assert.deepEqual(freshStrikes(list, '9'), [], 'ya avisado');
    assert.equal(nextSeen(list, '4'), '9');
    assert.equal(nextSeen([], null), null);
});

test('revisión 2026-12-04: apelar abre el reclamo con el pedido y el motivo «strike injusto»', () => {
    assert.equal(appealHref(strike(1)), '/account/reputation?reclamo=K1PYE98JWDAS6F66&motivo=STRIKE_INJUSTO');
    assert.equal(appealHref(strike(1, 'ACTIVE', null)), '/account/reputation');
    const page = readFileSync(new URL('../../src/features/account/routes/reputation/page.tsx', import.meta.url), 'utf8');
    assert.match(page, /params\.reclamo/);
    assert.match(page, /defaultOpen=\{Boolean\(claimOrder\)\}/, 'la página abre el reclamo al llegar con el pedido');
    const navbar = readFileSync(new URL('../../src/site/navigation/navbar.tsx', import.meta.url), 'utf8');
    assert.match(navbar, /<StrikeNotice\/>/, 'el aviso vive en el encabezado de toda la tienda');
});
