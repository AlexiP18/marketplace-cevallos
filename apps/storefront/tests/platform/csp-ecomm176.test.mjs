import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../next.config.ts', import.meta.url), 'utf8');
const body = source.slice(source.indexOf('export function contentSecurityPolicy'), source.indexOf('const nextConfig'));
const {contentSecurityPolicy} = await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(body, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);

test('ECOMM-176 (auditoría S9): en producción solo se cargan scripts propios y de PayPal', () => {
    const production = contentSecurityPolicy(true);
    assert.match(production, /script-src 'self' 'unsafe-inline' https:\/\/\*\.paypal\.com https:\/\/\*\.paypalobjects\.com/);
    assert.doesNotMatch(production, /unsafe-eval|script-src[^;]*\*(?!\.)/, 'sin eval ni comodín de dominios');
    assert.match(production, /object-src 'none'; base-uri 'self'; frame-ancestors 'self'/);
    assert.doesNotMatch(contentSecurityPolicy(false), /script-src/, 'en desarrollo React necesita eval');
    assert.match(source, /value: contentSecurityPolicy\(process\.env\.NODE_ENV === 'production'\)/);
    // El SDK de PayPal es el único script externo de la tienda.
    assert.match(readFileSync(new URL('../../src/features/checkout/routes/steps/paypal-button.tsx', import.meta.url), 'utf8'), /https:\/\/www\.paypal\.com\/sdk\/js/);
});
