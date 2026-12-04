import test from 'node:test';
import assert from 'node:assert/strict';
import { phases, stats } from './network-baseline.mjs';

test('ECOMM-188: las marcas acumuladas de curl se separan en DNS, TCP, TLS y servidor', () => {
    const row = phases({ dns: 0.004, connect: 0.094, tls: 0.284, ttfb: 0.390, total: 0.391, status: 200, ip: '157.151.232.8', http: '1.1' });
    assert.equal(row.dnsMs, 4);
    assert.ok(Math.abs(row.tcpMs - 90) < 1e-9);
    assert.ok(Math.abs(row.tlsMs - 190) < 1e-9);
    assert.ok(Math.abs(row.serverAndTransferMs - 106) < 1e-9);
    assert.equal(row.handshakeMs, 284);
    assert.equal(row.status, 200);
});

test('ECOMM-188: mediana y promedio de las muestras', () => {
    assert.deepEqual(stats([5, 1, 3]), { n: 3, min: 1, max: 5, median: 3, mean: 3 });
    assert.equal(stats([1, 2, 3, 4]).median, 2.5);
});
