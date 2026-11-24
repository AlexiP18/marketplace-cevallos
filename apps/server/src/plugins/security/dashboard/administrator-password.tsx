import { api, Button } from '@vendure/dashboard';
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { passwordChangeProblem, type PasswordChangeForm } from './password-change-rules';

const changePasswordMutation = `mutation ChangeActiveAdministratorPassword($currentPassword: String!, $newPassword: String!) {
    changeActiveAdministratorPassword(currentPassword: $currentPassword, newPassword: $newPassword) { success errorCode message }
}`;
type ChangePasswordResult = { changeActiveAdministratorPassword: { success: boolean; errorCode: string | null; message: string | null } };

const empty: PasswordChangeForm = { current: '', next: '', confirmation: '' };

/** ECOMM-114: «Cambiar contraseña» en el perfil, con la contraseña actual, la nueva y su confirmación. */
export function AdministratorPasswordBlock() {
    const id = useId();
    const [form, setForm] = useState(empty);
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failed, setFailed] = useState(false);

    // El campo «Contraseña» del formulario de Vendure la cambia sin pedir la actual; mientras este bloque esté en
    // pantalla se oculta (administrator-password.css) y la API rechaza ese camino.
    useEffect(() => {
        document.documentElement.setAttribute('data-verified-password-change', '');
        return () => document.documentElement.removeAttribute('data-verified-password-change');
    }, []);

    const mismatch = form.confirmation.length > 0 && form.next !== form.confirmation;
    const update = (field: keyof PasswordChangeForm) => (value: string) => { setForm(previous => ({ ...previous, [field]: value })); setMessage(''); };

    async function save() {
        const problem = passwordChangeProblem(form);
        if (problem) { setFailed(true); setMessage(problem); return; }
        setBusy(true); setMessage('');
        try {
            const { changeActiveAdministratorPassword: result } = (await api.mutate(changePasswordMutation, { currentPassword: form.current, newPassword: form.next })) as ChangePasswordResult;
            if (result.success) { setForm(empty); setFailed(false); setMessage('Contraseña actualizada. Úsala la próxima vez que inicies sesión.'); }
            else { setFailed(true); setMessage(result.message || 'No se pudo cambiar la contraseña.'); }
        } catch (cause) {
            setFailed(true); setMessage(cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '') : 'No se pudo cambiar la contraseña.');
        } finally { setBusy(false); }
    }

    const submitOnEnter = (event: KeyboardEvent<HTMLInputElement>) => {
        // El bloque está dentro del formulario del perfil: Enter no debe enviar «Actualizar».
        if (event.key === 'Enter') { event.preventDefault(); if (!busy) void save(); }
    };
    const field = (key: keyof PasswordChangeForm, label: string, autoComplete: string, extra?: { invalid?: boolean; describedBy?: string }) => (
        <label className="block text-sm font-medium" htmlFor={`${id}-${key}`}>{label}
            <input
                id={`${id}-${key}`}
                type={visible ? 'text' : 'password'}
                autoComplete={autoComplete}
                value={form[key]}
                maxLength={72}
                onChange={event => update(key)(event.target.value)}
                onKeyDown={submitOnEnter}
                aria-invalid={extra?.invalid || undefined}
                aria-describedby={extra?.describedBy}
                className="mt-1 h-9 w-full rounded-md border bg-background px-3 font-normal aria-[invalid=true]:border-destructive"
            />
        </label>
    );

    return <div className="space-y-4">
        <p className="text-sm text-muted-foreground">Por seguridad, confirma tu contraseña actual. La nueva debe tener entre 8 y 72 caracteres.</p>
        {field('current', 'Contraseña actual', 'current-password')}
        <div className="grid gap-4 @md:grid-cols-2">
            {field('next', 'Nueva contraseña', 'new-password')}
            {field('confirmation', 'Confirmar nueva contraseña', 'new-password', { invalid: mismatch, describedBy: mismatch ? `${id}-mismatch` : undefined })}
        </div>
        {mismatch && <p id={`${id}-mismatch`} className="text-sm text-destructive">Las contraseñas no coinciden.</p>}
        {!mismatch && form.confirmation.length > 0 && form.next.length >= 8 && <p className="text-sm text-muted-foreground">Las contraseñas coinciden.</p>}
        <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} /> Mostrar contraseñas
        </label>
        {message && <p role={failed ? 'alert' : 'status'} className={`text-sm ${failed ? 'text-destructive' : 'text-muted-foreground'}`}>{message}</p>}
        <Button type="button" disabled={busy} onClick={() => void save()}>{busy ? 'Cambiando…' : 'Cambiar contraseña'}</Button>
    </div>;
}
