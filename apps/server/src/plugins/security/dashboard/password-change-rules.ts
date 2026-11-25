export type PasswordChangeForm = { current: string; next: string; confirmation: string };

/** Revisión en el navegador antes de enviar; el servidor vuelve a verificar la contraseña actual y la política. */
export function passwordChangeProblem({ current, next, confirmation }: PasswordChangeForm): string | null {
    if (!current) return 'Escribe tu contraseña actual.';
    if (next.length < 8 || next.length > 72) return 'La nueva contraseña debe tener entre 8 y 72 caracteres.';
    if (next !== confirmation) return 'La confirmación no coincide con la nueva contraseña.';
    if (next === current) return 'La nueva contraseña debe ser distinta de la actual.';
    return null;
}

export type PasswordResetForm = { next: string; confirmation: string };

/** ECOMM-132: revisión de «Nueva contraseña» antes de enviar; el servidor aplica la misma política. */
export function passwordResetProblem({ next, confirmation }: PasswordResetForm): string | null {
    if (next.length < 8 || next.length > 72) return 'La nueva contraseña debe tener entre 8 y 72 caracteres.';
    if (next !== confirmation) return 'La confirmación no coincide con la nueva contraseña.';
    return null;
}

/** ECOMM-132: token del enlace del correo (`/login#restablecer=…`). */
export function resetTokenFromHash(hash: string): string | null {
    const match = /^#restablecer=([^&]+)$/.exec(hash);
    if (!match) return null;
    try {
        const token = decodeURIComponent(match[1]).trim();
        return token && token.length <= 200 ? token : null;
    } catch {
        return null;
    }
}

/** Correo con forma válida antes de pedir el enlace; el servidor responde igual exista o no. */
export const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.trim().length <= 254;
