import { expect, test, type Page } from '@playwright/test';

/**
 * ECOMM-188: recorridos mínimos en navegador contra un build de producción. Solo navegan como visitante: no inician
 * sesión, no agregan al carrito ni crean pedidos.
 */
const dashboardOrigin = process.env.E2E_DASHBOARD_URL || process.env.E2E_BASE_URL!;

/** Errores de consola y excepciones de la página desde que se llama hasta el final de la prueba. */
function watchErrors(page: Page) {
    const errors: string[] = [];
    page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
    page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
    // La consola de Chrome no dice qué recurso falló: se registra cada respuesta 4xx/5xx con su URL.
    page.on('response', response => { if (response.status() >= 400) errors.push(`http ${response.status()}: ${response.url()}`); });
    return errors;
}

async function noHorizontalScroll(page: Page) {
    return page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
}

/** Primer producto con stock del catálogo público, desde la portada. */
async function firstProductPath(page: Page) {
    await page.goto('/es');
    const href = await page.locator('main a[href*="/product/"]').first().getAttribute('href');
    expect(href, 'la portada enlaza al menos un producto').toBeTruthy();
    return href!;
}

test('a) portada /es y filtros de calzado sin errores de consola', async ({ page }) => {
    const errors = watchErrors(page);
    const home = await page.goto('/es');
    expect(home?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('main a[href*="/product/"]').first()).toBeVisible();

    const search = await page.goto('/es/search');
    expect(search?.status()).toBe(200);
    const products = page.locator('main a[href*="/product/"]');
    await expect(products.first()).toBeVisible();
    // Talla: el primer botón numérico del filtro. Color: el primero después de «Cualquiera».
    const size = page.getByRole('button', { name: /^\d{2}$/ }).first();
    const sizeLabel = (await size.textContent())!.trim();
    await size.click();
    await expect(page.getByRole('button', { name: sizeLabel, exact: true })).toHaveAttribute('aria-pressed', 'true');
    const color = page.getByRole('button', { name: 'Negro', exact: true });
    if (await color.count()) {
        await color.click();
        await expect(color).toHaveAttribute('aria-pressed', 'true');
    }
    await page.waitForLoadState('networkidle');
    // Con filtros quedan productos o el aviso de que no hay resultados, nunca una página rota.
    await expect(products.first().or(page.getByText(/No (encontramos|hay)/i).first())).toBeVisible();
    expect(errors).toEqual([]);
});

test('b) cambio de idioma es -> de -> en conserva los parámetros de la URL', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/es/search?q=Samba&sort=price-asc');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');

    await page.getByRole('button', { name: 'Español' }).click();
    await page.getByRole('menuitem', { name: 'Deutsch' }).click();
    await page.waitForURL(/\/de\/search\?/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    expect(new URL(page.url()).searchParams.get('q')).toBe('Samba');
    expect(new URL(page.url()).searchParams.get('sort')).toBe('price-asc');

    await page.getByRole('button', { name: 'Deutsch' }).click();
    await page.getByRole('menuitem', { name: 'English' }).click();
    await page.waitForURL(/\/en\/search\?/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(new URL(page.url()).pathname).toBe('/en/search');
    expect(new URL(page.url()).searchParams.get('q')).toBe('Samba');
    expect(new URL(page.url()).searchParams.get('sort')).toBe('price-asc');
    expect(errors).toEqual([]);
});

test('c) guía «Medir mi pie» y checkout bloqueado para invitados', async ({ page }) => {
    const errors = watchErrors(page);
    const product = await firstProductPath(page);
    await page.goto(product);
    await page.getByRole('button', { name: 'Medir mi pie' }).first().click();
    const guide = page.getByRole('dialog');
    await expect(guide).toBeVisible();
    await expect(guide.getByRole('heading', { name: 'Mide tu pie' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(guide).toBeHidden();

    // El carrito sin sesión abre LoginRequiredDialog con enlaces para iniciar sesión o registrarse y volver.
    await page.getByRole('button', { name: /Carrito multi-taller/ }).click();
    const login = page.getByRole('dialog');
    await expect(login.getByRole('heading', { name: 'Inicia sesión para ver tu carrito' })).toBeVisible();
    await expect(login.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', /\/es\/sign-in\?redirectTo=/);
    await expect(login.getByRole('link', { name: 'Crear cuenta' })).toHaveAttribute('href', /\/es\/register\?redirectTo=/);
    await page.keyboard.press('Escape');

    // Entrar directo al checkout sin sesión lleva al inicio de sesión, con regreso al checkout.
    await page.goto('/es/checkout');
    await page.waitForURL(/\/es\/sign-in\?redirectTo=%2Fcheckout/);
    await expect(page.getByRole('button', { name: 'Ingresar' }).last()).toBeVisible();
    expect(errors).toEqual([]);
});

test('d) /dashboard/login responde al recargar y la tienda no se desborda en un móvil de 390x844', async ({ page }) => {
    const first = await page.goto(`${dashboardOrigin}/dashboard/login`);
    expect(first?.status()).toBe(200);
    const reload = await page.reload();
    expect(reload?.status()).toBe(200);
    await expect(page.locator('body')).not.toContainText(/Not Found|Cannot GET|404/);
    await expect(page.locator('input[type="password"]')).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    const product = await firstProductPath(page);
    const measured: Record<string, { scrollWidth: number; clientWidth: number }> = {};
    for (const path of ['/es', '/es/search', product, '/es/sign-in']) {
        await page.goto(path);
        await page.waitForLoadState('networkidle');
        measured[path] = await noHorizontalScroll(page);
    }
    await page.goto(`${dashboardOrigin}/dashboard/login`);
    await expect(page.locator('input[type="password"]')).toBeVisible();
    measured['/dashboard/login'] = await noHorizontalScroll(page);
    test.info().annotations.push({ type: 'viewport-390x844', description: JSON.stringify(measured) });
    for (const [path, size] of Object.entries(measured)) {
        expect(size.scrollWidth, `${path}: scrollWidth <= clientWidth`).toBeLessThanOrEqual(size.clientWidth);
    }
});
