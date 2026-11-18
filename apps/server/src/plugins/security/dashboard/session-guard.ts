/**
 * Guardián de sesión del dashboard (código de navegador, sin dependencias del backend).
 *
 * El dashboard de Vendure 3.7 no borra el JWT al cerrar sesión y espera que un token inválido
 * se trate como anónimo; esta API responde HTTP 401 (RNF-02), lo que dejaba la pantalla en blanco.
 *
 * ECOMM-101: el dashboard también guarda en `localStorage` el token del último canal elegido y lo envía en cada consulta.
 * Si en el mismo navegador entró antes otro usuario (el superadministrador u otro taller), el usuario nuevo consulta un
 * canal sin permisos: la API responde FORBIDDEN (HTTP 403) y el dashboard se queda cargando o no termina el login.
 * Por eso:
 * - al iniciar o cerrar sesión se olvida el canal guardado (Vendure elige después el canal del usuario);
 * - si las consultas de arranque responden 403 con una sesión, se borran la sesión y el canal y se recarga una sola
 *   vez, para mostrar el formulario de inicio de sesión.
 *
 * ECOMM-107: solo cuentan como arranque el usuario (`CurrentUserInformation`) y el canal activo
 * (`ChannelInformation` con `activeChannel`). La lista de canales (también `ChannelInformation`) puede responder 403 a
 * un rol sin `ReadChannel` sin que la sesión sea inválida, y las consultas anónimas del formulario siempre responden
 * 403: ninguna de las dos debe cerrar la sesión ni gastar la recarga.
 *
 * Se serializa con `toString()` y se inyecta en el index.html antes del bundle, por lo que la
 * función debe ser autocontenida.
 */
type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };
type FetchLike = (input: unknown, init?: { body?: unknown; headers?: unknown }) => Promise<{ status: number; ok: boolean }>;
export type SessionGuardWindow = {
    fetch: FetchLike;
    localStorage: StorageLike;
    sessionStorage: StorageLike;
    location: { reload(): void };
};

export function installDashboardSessionGuard(win: SessionGuardWindow) {
    const sessionKey = 'vendure-session-token';
    const channelKey = 'vendure-selected-channel-token';
    const reloadFlag = 'calzarte-session-reset';
    const original = win.fetch;
    const urlOf = (input: any): string => typeof input === 'string' ? input : String(input?.href ?? input?.url ?? '');
    /** Tipo y nombre de la operación GraphQL («mutation Login» → ['mutation', 'Login']); los envíos multipart no tienen. */
    const operationOf = (body: unknown): [string, string] => {
        if (typeof body !== 'string') return ['', ''];
        try {
            const match = /^\s*(query|mutation)\b\s*(\w*)/.exec(JSON.parse(body).query ?? '');
            return match ? [match[1], match[2]] : ['', ''];
        } catch { return ['', '']; }
    };
    /** La sesión va en `authorization` (tokenMethod bearer); sin ella la consulta es anónima. */
    const hasSession = (headers: any): boolean => {
        if (!headers) return false;
        if (typeof headers.get === 'function') return Boolean(headers.get('authorization'));
        const keys = Array.isArray(headers) ? headers.map((entry: any) => entry[0]) : Object.keys(headers);
        return keys.some((key: string) => String(key).toLowerCase() === 'authorization');
    };
    const isSessionBootstrap = (name: string, body: unknown) => {
        if (name === 'CurrentUserInformation') return true;
        if (name !== 'ChannelInformation' || typeof body !== 'string') return false;
        try { return /\bactiveChannel\b/.test(JSON.parse(body).query ?? ''); } catch { return false; }
    };
    const isLogout = (body: unknown) => {
        if (typeof body !== 'string') return false;
        try { return /^\s*mutation\b[^{]*\{\s*logout\b/.test(JSON.parse(body).query ?? ''); } catch { return false; }
    };
    const resetOnce = () => {
        win.localStorage.removeItem(sessionKey);
        win.localStorage.removeItem(channelKey);
        if (!win.sessionStorage.getItem(reloadFlag)) {
            win.sessionStorage.setItem(reloadFlag, '1');
            win.location.reload();
        }
    };
    win.fetch = async (input, init) => {
        const response = await original(input, init);
        try {
            if (!/\/admin-api(?:[?#]|$)/.test(urlOf(input))) return response;
            const [kind, name] = operationOf(init?.body);
            if (response.status === 401) {
                resetOnce();
            } else if (response.status === 403 && kind === 'query' && hasSession(init?.headers) && isSessionBootstrap(name, init?.body)) {
                // Sesión válida pero con el canal de otro usuario, o un usuario sin acceso: volver al formulario limpio.
                resetOnce();
            } else if (response.ok) {
                win.sessionStorage.removeItem(reloadFlag);
                if (isLogout(init?.body)) {
                    win.localStorage.removeItem(sessionKey);
                    win.localStorage.removeItem(channelKey);
                } else if (kind === 'mutation' && name === 'Login') {
                    // Antes de que el dashboard consulte el usuario: sin el canal anterior, Vendure guarda el del usuario nuevo.
                    win.localStorage.removeItem(channelKey);
                }
            }
        } catch { /* sin almacenamiento disponible: el dashboard sigue su flujo normal */ }
        return response;
    };
}

/** Script clásico para el index.html; se ejecuta antes de que el dashboard haga su primera consulta. */
export function dashboardSessionGuardScript() {
    return `<script>(${installDashboardSessionGuard.toString()})(window);</script>`;
}
