/**
 * ECOMM-228: reglas de la foto de perfil del cliente, compartidas por el servidor y la tienda (sin dependencias).
 *
 * El navegador recorta la foto elegida a un círculo de 320 px y envía ese recorte; el servidor lo valida y lo vuelve a
 * codificar. `MAX_SOURCE_BYTES` es el archivo que el cliente puede elegir; `MAX_UPLOAD_BYTES`, lo que llega al servidor.
 */
export const AVATAR_SIZE = 320;
export const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 512 * 1024;
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AvatarType = typeof AVATAR_TYPES[number];

/** Firma de los primeros bytes: el tipo declarado no basta. */
export function sniffImage(bytes: Uint8Array): AvatarType | null {
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)) return 'image/png';
    if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
    return null;
}

export type AvatarProblem = 'format' | 'type' | 'too-large' | 'mismatch';

/** Separa un data URL de imagen y lo valida: tipo admitido, tamaño máximo y bytes que coinciden con el tipo. */
export function parseAvatarDataUrl(value: string): { type: AvatarType; bytes: Buffer } | { problem: AvatarProblem } {
    const match = /^data:([a-z/]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value.trim());
    if (!match) return { problem: 'format' };
    const type = match[1] as AvatarType;
    if (!AVATAR_TYPES.includes(type)) return { problem: 'type' };
    // Tamaño decodificado sin decodificar todavía: base64 usa 4 caracteres por cada 3 bytes.
    if (Math.floor((match[2].length * 3) / 4) > MAX_UPLOAD_BYTES + 2) return { problem: 'too-large' };
    const bytes = Buffer.from(match[2], 'base64');
    if (bytes.length > MAX_UPLOAD_BYTES) return { problem: 'too-large' };
    if (sniffImage(bytes) !== type) return { problem: 'mismatch' };
    return { type, bytes };
}

export const AVATAR_MESSAGES: Record<AvatarProblem | 'dimensions' | 'unreadable' | 'no-customer', string> = {
    format: 'La foto no llegó completa. Elige la foto otra vez.',
    type: 'Usa una foto JPG, PNG o WebP.',
    'too-large': 'La foto recortada pesa más de 512 KB. Elige otra o recórtala de nuevo.',
    mismatch: 'El archivo no es la imagen que dice ser. Elige otra foto.',
    dimensions: 'La foto debe medir entre 64 y 4096 píxeles por lado.',
    unreadable: 'No se pudo leer la foto. Elige otra foto JPG, PNG o WebP.',
    'no-customer': 'Inicia sesión para cambiar tu foto.',
};
