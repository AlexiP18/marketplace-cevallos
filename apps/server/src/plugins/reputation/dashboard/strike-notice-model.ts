/**
 * Revisión del 2026-12-04: aviso en vivo del GAD Cevallos cuando un taller registra un strike a un cliente. Módulo puro
 * (lo prueba node:test).
 */
export type StrikeNotice = { id: string; createdAt: string; categoryLabel: string; reason: string; orderCode: string | null; workshopName: string; customerName: string | null };
export type ReputationNotices = { latestId: string | null; strikes: StrikeNotice[]; openCases: number };

export const reputationNoticesQuery = `query ReputationNotices($afterId: ID) { reputationNotices(afterId: $afterId) { latestId openCases strikes { id createdAt categoryLabel reason orderCode workshopName customerName } } }`;
export const loginStampQuery = `query ReputationNoticeLogin { activeAdministrator { id user { id lastLogin } } }`;
/** Cada cuánto se consulta si hay strikes nuevos con el dashboard abierto. */
export const STRIKE_NOTICE_POLL_MS = 20_000;
/** Último strike avisado, por usuario. En localStorage: lo registrado con el dashboard cerrado se avisa al volver. */
export const strikeSeenKey = (userId: string) => `calzarte:reputation-notices:${userId}`;
/** Inicio de sesión en el que ya se mostró el aviso de entrada (casos abiertos), por usuario. */
export const strikeEntryKey = (userId: string) => `${strikeSeenKey(userId)}:entrada`;

/**
 * Qué mostrar tras una consulta. Al entrar (una vez por inicio de sesión) se abre con strikes nuevos o casos abiertos;
 * con el dashboard abierto, solo con strikes nuevos. `seen` es el último strike que este navegador ya avisó.
 */
export function strikeNoticeDecision(result: ReputationNotices, seen: string | null, entry: boolean) {
    const fresh = result.strikes.filter(strike => !seen || Number(strike.id) > Number(seen));
    const open = fresh.length > 0 || (entry && result.openCases > 0);
    const latest = Math.max(Number(seen || 0), Number(result.latestId || 0), ...fresh.map(strike => Number(strike.id)));
    return { open, fresh, seen: latest > 0 ? String(latest) : seen };
}

/** ECOMM-247: strikes del propio taller, para su personal. */
export type WorkshopStrike = Pick<StrikeNotice, 'id' | 'createdAt' | 'categoryLabel' | 'reason' | 'orderCode'>;
export type WorkshopStrikeNotices = { latestId: string | null; active: number; max: number; strikes: WorkshopStrike[] };
export const workshopStrikeNoticesQuery = `query WorkshopStrikeNotices($afterId: ID) { workshopStrikeNotices(afterId: $afterId) { latestId active max strikes { id createdAt categoryLabel reason orderCode } } }`;
/** Último strike del taller ya visto, por usuario y canal: cada persona del taller lo ve una vez en su navegador. */
export const workshopStrikeSeenKey = (userId: string, channelId: string) => `calzarte:workshop-strikes:${userId}:${channelId}`;

/** Código del canal principal de Vendure: no es un taller. */
const DEFAULT_CHANNEL_CODE = '__default_channel__';
/** Personal de un taller con sus permisos ya cargados; el GAD Cevallos tiene su propio aviso. */
export function workshopStrikeAudience(permissions: readonly string[] | undefined, channelCode: string | undefined) {
    if (!permissions || !channelCode || channelCode === DEFAULT_CHANNEL_CODE) return false;
    return permissions.includes('ReadOrder') && !permissions.includes('SuperAdmin');
}

export function workshopStrikeTitle(count: number) {
    return count === 1 ? 'Tu taller recibió un strike' : `Tu taller recibió ${count} strikes`;
}

export function workshopStrikeStanding(active: number, max: number) {
    const left = Math.max(0, max - active);
    const count = `Tu taller tiene ${active} de ${max} strikes vigentes.`;
    return left === 0 ? `${count} El acceso al panel queda bloqueado.` : `${count} Con ${left === 1 ? '1 más' : `${left} más`} pierde el acceso al panel y su tienda deja de mostrarse.`;
}
