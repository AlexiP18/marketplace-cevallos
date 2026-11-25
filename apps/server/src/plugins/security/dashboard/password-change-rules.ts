export type PasswordChangeForm = { current: string; next: string; confirmation: string };

/** Revisión en el navegador antes de enviar; el servidor vuelve a verificar la contraseña actual y la política. */
export function passwordChangeProblem({ current, next, confirmation }: PasswordChangeForm): string | null {
    if (!current) return 'Escribe tu contraseña actual.';
    if (next.length < 8 || next.length > 72) return 'La nueva contraseña debe tener entre 8 y 72 caracteres.';
    if (next !== confirmation) return 'La confirmación no coincide con la nueva contraseña.';
    if (next === current) return 'La nueva contraseña debe ser distinta de la actual.';
    return null;
}
