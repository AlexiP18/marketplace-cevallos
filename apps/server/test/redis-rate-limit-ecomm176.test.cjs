const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const IORedis = require('ioredis');
const { RedisRateLimiter } = require('../src/plugins/security/redis-rate-limit');

const request = { authorization: 'Bearer cliente', ip: '10.0.0.1' };

test('ECOMM-176 (N3): si Redis no responde se usa el límite en memoria', async () => {
    const down = { eval: async () => { throw new Error('ECONNREFUSED'); }, zrem: async () => 0 };
    const limiter = new RedisRateLimiter(down, 'test');
    for (let attempt = 0; attempt < 10; attempt++) (await limiter.reserve('applyWorkshopCoupon', {}, request)).settle('failure');
    assert.equal(await limiter.reserve('applyWorkshopCoupon', {}, request), null, 'la memoria también frena');
    assert.ok(await limiter.reserve('login', { username: 'nadie@test' }, request), 'una operación sin intentos pasa');
});

test('ECOMM-176 (N3): con Redis el límite se comparte entre procesos y cuenta solo lo que debe', async t => {
    const redis = new IORedis({ host: process.env.REDIS_HOST || '127.0.0.1', port: Number(process.env.REDIS_PORT || 6479), password: process.env.REDIS_PASSWORD || undefined, lazyConnect: true, enableOfflineQueue: false, maxRetriesPerRequest: 0, connectTimeout: 1000 });
    redis.on('error', () => undefined);
    try { await redis.connect(); await redis.ping(); } catch { t.skip('Redis local no disponible'); redis.disconnect(); return; }
    const prefix = `rate-test-${process.pid}-${Date.now()}`;
    try {
        // Dos procesos de la API: el fallo en uno cuenta en el otro.
        const first = new RedisRateLimiter(redis, prefix), second = new RedisRateLimiter(redis, prefix);
        for (let attempt = 0; attempt < 5; attempt++) (await first.reserve('applyWorkshopCoupon', {}, request)).settle('failure');
        for (let attempt = 0; attempt < 5; attempt++) (await second.reserve('applyWorkshopCoupon', {}, request)).settle('failure');
        await new Promise(resolve => setTimeout(resolve, 50));
        assert.equal(await first.reserve('applyWorkshopCoupon', {}, request), null, 'el undécimo fallo se frena en cualquier proceso');
        // Un éxito no cuenta en una regla de fallos.
        const login = { username: 'ana@test' };
        for (let attempt = 0; attempt < 12; attempt++) (await first.reserve('login', login, request)).settle('success');
        await new Promise(resolve => setTimeout(resolve, 50));
        assert.ok(await second.reserve('login', login, request), 'los inicios de sesión correctos no bloquean');
        // Una regla de intentos cuenta todo: 3 restablecimientos por correo y hora.
        for (let attempt = 0; attempt < 3; attempt++) assert.ok(await first.reserve('requestPasswordReset', { emailAddress: 'ana@test' }, request));
        assert.equal(await second.reserve('requestPasswordReset', { emailAddress: 'ANA@test' }, request), null);
        const keys = await redis.keys(`${prefix}:rate-limit:*`);
        assert.ok(keys.length > 0);
        for (const key of keys) assert.ok((await redis.pttl(key)) > 0, `${key} vence solo`);
    } finally {
        const keys = await redis.keys(`${prefix}:rate-limit:*`);
        if (keys.length) await redis.del(...keys);
        redis.disconnect();
    }
});
