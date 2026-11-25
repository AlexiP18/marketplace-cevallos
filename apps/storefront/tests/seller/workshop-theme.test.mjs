import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

const source = readFileSync(new URL('../../src/features/seller/workshops/theme.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext}}).outputText;
const {safeBackgroundCss, workshopHeaderTheme, visibleContactLinks} = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

const base = {
    backgroundType: 'GRADIENT', backgroundCss: 'linear-gradient(90deg, #0b1220 0%, #1e3a5f 100%)', backgroundImage: null, overlayOpacity: 45,
    textColor: '#ffffff', primaryColor: '#9a3412', primaryForeground: '#ffffff', accentColor: '#facc15', accentForeground: '#111827',
    tagline: '', about: '', schedule: '', showAddress: true, showPhone: true, showEmail: true, showWhatsapp: true, showSocial: true, showWholesaleLink: true,
};

test('acepta degradados, colores y patrones SVG en data: y rechaza lo demás', () => {
    assert.equal(safeBackgroundCss('#fef3c7'), '#fef3c7');
    assert.ok(safeBackgroundCss('radial-gradient(circle at 20% 20%, #1e3a5f 0%, #0b1220 70%)'));
    assert.ok(safeBackgroundCss(`url("data:image/svg+xml,%3Csvg%20xmlns%3D'x'%3E%3C%2Fsvg%3E") repeat, #faf6f0`));
    for (const css of ['red; position: fixed', 'url(https://evil.example/x.png)', 'url("javascript:alert(1)")', 'expression(alert(1))', '</style><script>', 'x'.repeat(2001), '', null]) {
        assert.equal(safeBackgroundCss(css), null, String(css));
    }
});

test('sin personalización o con un fondo inválido se usa el diseño por defecto', () => {
    assert.equal(workshopHeaderTheme(null), null);
    assert.equal(workshopHeaderTheme({...base, backgroundCss: 'red; top: 0'}), null);
    assert.equal(workshopHeaderTheme({...base, backgroundType: 'IMAGE', backgroundCss: null, backgroundImage: null}), null);
});

test('arma el tema con imagen y oscurecimiento acotado, y corrige colores inválidos', () => {
    const theme = workshopHeaderTheme({...base, backgroundType: 'IMAGE', backgroundCss: null, backgroundImage: {preview: '/assets/fondo.jpg'}, overlayOpacity: 95, primaryColor: 'red'});
    assert.equal(theme.image, '/assets/fondo.jpg');
    assert.equal(theme.backgroundCss, null);
    assert.equal(theme.overlay, 0.8);
    assert.equal(theme.primary, '#111827');
    assert.equal(workshopHeaderTheme(base).backgroundCss, base.backgroundCss);
});

test('muestra solo los contactos que el taller eligió', () => {
    const links = ['phone', 'whatsapp', 'facebook', 'website'].map(kind => ({kind, href: `https://${kind}.example`, label: kind}));
    assert.deepEqual(visibleContactLinks(links, null).map(link => link.kind), ['phone', 'whatsapp', 'facebook', 'website']);
    assert.deepEqual(visibleContactLinks(links, {...base, showPhone: false, showSocial: false}).map(link => link.kind), ['whatsapp']);
    assert.deepEqual(visibleContactLinks(links, {...base, showWhatsapp: false}).map(link => link.kind), ['phone', 'facebook', 'website']);
});
