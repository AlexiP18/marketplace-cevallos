import type { NextFunction, Request, Response } from 'express';

const RASTER_PATH = /\.(jpe?g|png|webp|gif|avif)$/i;

/**
 * Cabeceras de `/assets` (auditoría S2): sin adivinar el tipo y con una CSP que no deja ejecutar nada si un archivo se
 * abre como documento. Lo que no es una imagen raster (por ejemplo, un SVG anterior a esta regla) se entrega como
 * descarga, no se muestra en el mismo origen del dashboard.
 */
export function assetSecurityHeaders(req: Request, res: Response, next: NextFunction) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
    const pathname = (req.originalUrl || req.url || '').split('?')[0];
    if (!RASTER_PATH.test(pathname)) res.setHeader('Content-Disposition', 'attachment');
    next();
}
