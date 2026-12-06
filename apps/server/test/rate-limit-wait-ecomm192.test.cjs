const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('ts-node').register({ project: path.join(__dirname, '../tsconfig.json'), compiler: require.resolve('typescript', { paths: [path.join(__dirname, '..')] }), transpileOnly: true });
const IORedis = require('ioredis');
const { RATE_LIMIT_MESSAGE, RATE_LIMIT_RULES, RateLimiter, rateLimitMessage, waitForRule } = require('../src/plugins/security/rate-limit');
const { RedisRateLimiter } = require('../src/plugins/security/redis-rate-limit');

const MINUTE = 60_000;
const request = { authorization: '', ip: '203.0.113.9' };
const seller = email => ({ input: { administrator: { emailAddress: email } } });

test('ECOMM-192: la espera es hasta que vence el intento que deja la cuenta bajo el límite', () => {
    assert.equal(waitForRule([0, 10, 20], 3, 60, 30), 30, 'vence el primero de tres');
    assert.equal(waitForRule([0, 10, 20, 25], 3, 60, 30), 40, 'con cuatro, debe vencer también el segundo');
    assert.equal(waitForRule([20, 0, 10], 3, 60, 30), 30, 'sin importar el orden');
    assert.equal(waitForRule([0, 10], 3, 60, 30), 0, 'bajo el límite no hay espera');
    assert.equal(rateLimitMessage(0), RATE_LIMIT_MESSAGE);
    assert.equal(rateLimitMessage(30 * MINUTE), 'Demasiados intentos. Espera 30 minutos e inténtalo de nuevo.');
    assert.equal(rateLimitMessage(61_000), 'Demasiados intentos. Espera 2 minutos e inténtalo de nuevo.', 'se redondea hacia arriba');
    assert.equal(rateLimitMessage(5_000), 'Demasiados intentos. Espera 1 minuto e inténtalo de nuevo.');
});

test('ECOMM-192: el registro de talleres conserva su límite (3 por correo y hora) y dice cuánto falta', () => {
    assert.deepEqual(RATE_LIMIT_RULES.registerSeller.map(rule => [rule.name, rule.limit, rule.windowMs / MINUTE, rule.countOn]),
        [['seller', 3, 60, 'attempt'], ['seller-all-hour', 20, 60, 'success'], ['seller-all-day', 50, 1440, 'success']]);
    const limiter = new RateLimiter();
    const start = Date.now();
    for (const minutes of [0, 10, 20]) limiter.reserve('registerSeller', seller('ana@taller.ec'), request, start + minutes * MINUTE).settle('failure');
    const now = start + 30 * MINUTE;
    assert.equal(limiter.reserve('registerSeller', seller('ana@taller.ec'), request, now), null);
    assert.equal(limiter.retryAfter('registerSeller', seller('ANA@taller.ec'), request, now), 30 * MINUTE);
    assert.equal(limiter.retryAfter('registerSeller', seller('otro@taller.ec'), request, now), 0, 'otro correo no espera');
    assert.ok(limiter.reserve('registerSeller', seller('ana@taller.ec'), request, start + 60 * MINUTE + 1), 'al vencer el primer intento vuelve a pasar');
});

test('ECOMM-192: el rechazo lleva los minutos en el mensaje y los segundos en extensions', async () => {
    const { RateLimitInterceptor } = require('../src/plugins/security/api/rate-limit.interceptor');
    const { of, lastValueFrom } = require('rxjs');
    const graphql = require('@nestjs/graphql');
    const original = graphql.GqlExecutionContext.create;
    graphql.GqlExecutionContext.create = () => ({
        getInfo: () => ({ fieldName: 'registerSeller', parentType: { name: 'Mutation' } }),
        getContext: () => ({ req: { headers: {}, ip: '203.0.113.10' } }),
        getArgs: () => seller('espera@taller.ec'),
    });
    try {
        const interceptor = new RateLimitInterceptor();
        const context = { getType: () => 'graphql' };
        for (let attempt = 0; attempt < 3; attempt++) await lastValueFrom(interceptor.intercept(context, { handle: () => of(Promise.resolve({ success: false })) }));
        const error = await lastValueFrom(interceptor.intercept(context, { handle: () => of(Promise.resolve({ success: true })) })).then(() => null, value => value);
        assert.ok(error, 'el cuarto intento se rechaza');
        assert.match(error.message, /^Demasiados intentos\. Espera (59|60) minutos e inténtalo de nuevo\.$/);
        assert.equal(error.extensions.code, 'USER_INPUT_ERROR');
        assert.ok(error.extensions.retryAfterSeconds > 59 * 60 && error.extensions.retryAfterSeconds <= 3600, String(error.extensions.retryAfterSeconds));
    } finally {
        graphql.GqlExecutionContext.create = original;
    }
});

test('ECOMM-192: si Redis no responde, la espera sale del límite en memoria', async () => {
    const down = { eval: async () => { throw new Error('ECONNREFUSED'); }, zrem: async () => 0 };
    const limiter = new RedisRateLimiter(down, 'test');
    for (let attempt = 0; attempt < 3; attempt++) (await limiter.reserve('requestPasswordReset', { emailAddress: 'ana@test' }, request)).settle('success');
    assert.equal(await limiter.reserve('requestPasswordReset', { emailAddress: 'ana@test' }, request), null);
    const wait = await limiter.retryAfter('requestPasswordReset', { emailAddress: 'ana@test' }, request);
    assert.ok(wait > 59 * MINUTE && wait <= 60 * MINUTE, String(wait));
});

test('ECOMM-192: con Redis la espera se calcula con los intentos compartidos', async t => {
    const redis = new IORedis({ host: process.env.REDIS_HOST || '127.0.0.1', port: Number(process.env.REDIS_PORT || 6479), password: process.env.REDIS_PASSWORD || undefined, lazyConnect: true, enableOfflineQueue: false, maxRetriesPerRequest: 0, connectTimeout: 1000 });
    redis.on('error', () => undefined);
    try { await redis.connect(); await redis.ping(); } catch { t.skip('Redis local no disponible'); redis.disconnect(); return; }
    const prefix = `rate-wait-${process.pid}-${Date.now()}`;
    try {
        const first = new RedisRateLimiter(redis, prefix), second = new RedisRateLimiter(redis, prefix);
        const start = Date.now();
        for (const minutes of [0, 10, 20]) assert.ok(await first.reserve('registerSeller', seller('ana@taller.ec'), request, start + minutes * MINUTE));
        const now = start + 30 * MINUTE;
        assert.equal(await second.reserve('registerSeller', seller('ana@taller.ec'), request, now), null);
        assert.equal(await second.retryAfter('registerSeller', seller('ana@taller.ec'), request, now), 30 * MINUTE);
        assert.equal(await second.retryAfter('registerSeller', seller('otro@taller.ec'), request, now), 0);
    } finally {
        const keys = await redis.keys(`${prefix}:rate-limit:*`);
        if (keys.length) await redis.del(...keys);
        redis.disconnect();
    }
});
