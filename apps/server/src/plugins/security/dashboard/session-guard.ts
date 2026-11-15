/**
 * Guardián de sesión del dashboard (código de navegador, sin dependencias del backend).
 *
 * El dashboard de Vendure 3.7 no borra el JWT al cerrar sesión y espera que un token inválido
 * se trate como anónimo; esta API responde HTTP 401 (RNF-02), lo que dejaba la pantalla en blanco.
 * Se serializa con `toString()` y se inyecta en el index.html antes del bundle, por lo que la
 * función debe ser autocontenida.
 */
type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
type FetchLike = (input: unknown, init?: { body?: unknown }) => Promise<{ status: number; ok: boolean }>;
export type SessionGuardWindow = {
    fetch: FetchLike;
    localStorage: StorageLike;
    sessionStorage: StorageLike;
    location: { reload(): void };
};

export function installDashboardSessionGuard(win: SessionGuardWindow) {
    const sessionKey = 'vendure-session-token';
    const reloadFlag = 'calzarte-session-reset';
    const original = win.fetch;
    const urlOf = (input: any): string => typeof input === 'string' ? input : String(input?.href ?? input?.url ?? '');
    const isLogout = (body: unknown) => {
        if (typeof body !== 'string') return false;
        try { return /^\s*mutation\b[^{]*\{\s*logout\b/.test(JSON.parse(body).query ?? ''); } catch { return false; }
    };
    win.fetch = async (input, init) => {
        const response = await original(input, init);
        try {
            if (!/\/admin-api(?:[?#]|$)/.test(urlOf(input))) return response;
            if (response.status === 401) {
                win.localStorage.removeItem(sessionKey);
                if (!win.sessionStorage.getItem(reloadFlag)) {
                    win.sessionStorage.setItem(reloadFlag, '1');
                    win.location.reload();
                }
            } else if (response.ok) {
                win.sessionStorage.removeItem(reloadFlag);
                if (isLogout(init?.body)) win.localStorage.removeItem(sessionKey);
            }
        } catch { /* sin almacenamiento disponible: el dashboard sigue su flujo normal */ }
        return response;
    };
}

/** Script clásico para el index.html; se ejecuta antes de que el dashboard haga su primera consulta. */
export function dashboardSessionGuardScript() {
    return `<script>(${installDashboardSessionGuard.toString()})(window);</script>`;
}
