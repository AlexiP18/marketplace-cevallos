/**
 * ECOMM-202: corrige lo que escribe un lector USB configurado en inglés cuando la computadora usa el teclado
 * latinoamericano o español. El lector «teclea» `SBX1:` con la tecla que en esas distribuciones es la «ñ» y cada guion
 * con la del apóstrofo, así que llega `SBX1Ñ1a2b'…`. Solo se corrigen los códigos propios (QR de par `SBX1` y de percha
 * `SBS1`); cualquier otro texto, como un SKU o el código visible de una percha, se devuelve tal cual, sin espacios.
 *
 * No usa nada del servidor: la comparten el dashboard y los servicios.
 */
export function normalizeScannedCode(value: string): string {
    const raw = value.trim();
    const match = /^(sb[xs]1)[:ñ](.+)$/i.exec(raw);
    if (!match) return raw;
    return `${match[1].toUpperCase()}:${match[2].replace(/'/g, '-').toLowerCase()}`;
}
