import type { RequestContext } from '@vendure/core';

/**
 * Contexto que se guarda en un trabajo de BullMQ. Los Workers usan canal, sesión, usuario y
 * permisos, nunca la petición HTTP: se elimina `_req` para no persistir en Redis (ni en su AOF)
 * la cabecera Authorization, cookies u otras cabeceras del navegador.
 */
export function jobContext(ctx: RequestContext) {
    const serialized = ctx.serialize();
    delete serialized._req;
    return serialized;
}
