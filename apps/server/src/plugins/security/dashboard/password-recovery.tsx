import { api, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@vendure/dashboard';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { looksLikeEmail, passwordResetProblem, resetTokenFromHash } from './password-change-rules';

const requestMutation = `mutation RequestAdministratorPasswordReset($emailAddress: String!) {
    requestAdministratorPasswordReset(emailAddress: $emailAddress)
}`;
const resetMutation = `mutation ResetAdministratorPassword($token: String!, $password: String!) {
    resetAdministratorPassword(token: $token, password: $password) { success errorCode message }
}`;
type ResetResult = { resetAdministratorPassword: { success: boolean; errorCode: string | null; message: string | null } };

const errorText = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '') : fallback);
const inputClass = 'mt-1 h-9 w-full rounded-md border bg-background px-3 font-normal aria-[invalid=true]:border-destructive';

/**
 * Estos formularios se abren en un diálogo (portal), pero React propaga el envío al formulario de inicio de sesión que
 * los contiene en el árbol: se detiene aquí para no intentar entrar con campos vacíos.
 */
const handled = (action: () => void) => (event: FormEvent) => { event.preventDefault(); event.stopPropagation(); action(); };

/**
 * ECOMM-132: «¿Olvidaste tu contraseña?» bajo el inicio de sesión del dashboard. Pide el correo y envía el enlace; al
 * volver con `/login#restablecer=…` abre «Nueva contraseña».
 */
export function AdministratorPasswordRecovery() {
    const id = useId();
    const [mode, setMode] = useState<'closed' | 'request' | 'reset'>('closed');
    const [token, setToken] = useState<string | null>(null);
    const [email, setEmail] = useState('');
    const [next, setNext] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [visible, setVisible] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failed, setFailed] = useState(false);
    const [notice, setNotice] = useState('');

    useEffect(() => {
        const found = resetTokenFromHash(window.location.hash);
        if (!found) return;
        // El token sale de la barra de direcciones y del historial apenas se lee.
        window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        setToken(found);
        setMode('reset');
    }, []);

    const open = (target: typeof mode) => { setMode(target); setMessage(''); setFailed(false); };
    const fail = (text: string) => { setFailed(true); setMessage(text); };

    async function sendLink() {
        if (!looksLikeEmail(email)) return fail('Escribe el correo con el que entras al panel.');
        setBusy(true); setMessage('');
        try {
            await api.mutate(requestMutation, { emailAddress: email.trim() });
            setMode('closed');
            setNotice('Si el correo corresponde a una cuenta del panel, te enviamos un enlace para crear una nueva contraseña. Revisa también la carpeta de spam; el enlace vence en 1 hora.');
        } catch (cause) {
            fail(errorText(cause, 'No se pudo enviar el enlace. Inténtalo de nuevo.'));
        } finally { setBusy(false); }
    }

    async function saveNew() {
        const problem = passwordResetProblem({ next, confirmation });
        if (problem) return fail(problem);
        if (!token) return fail('El enlace no es válido. Pide uno nuevo.');
        setBusy(true); setMessage('');
        try {
            const { resetAdministratorPassword: result } = (await api.mutate(resetMutation, { token, password: next })) as ResetResult;
            if (!result.success) {
                // Con el enlace vencido o usado, solo queda pedir otro.
                if (result.errorCode !== 'PASSWORD_VALIDATION') setToken(null);
                return fail(result.message || 'No se pudo guardar la contraseña.');
            }
            setToken(null); setNext(''); setConfirmation(''); setMode('closed');
            setNotice('Contraseña actualizada. Inicia sesión con la nueva; las sesiones abiertas de tu cuenta se cerraron.');
        } catch (cause) {
            fail(errorText(cause, 'No se pudo guardar la contraseña.'));
        } finally { setBusy(false); }
    }

    const mismatch = confirmation.length > 0 && next !== confirmation;
    return <div className="w-full space-y-2 text-center">
        {notice && <p role="status" className="rounded-md border bg-muted/40 p-3 text-left text-sm">{notice}</p>}
        <Button type="button" variant="link" className="h-auto p-0 text-sm" onClick={() => { setNotice(''); open('request'); }}>¿Olvidaste tu contraseña?</Button>

        <Dialog open={mode === 'request'} onOpenChange={value => !value && setMode('closed')}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Restablecer contraseña</DialogTitle>
                    <DialogDescription>Escribe el correo con el que entras al panel. Te enviaremos un enlace para crear una nueva contraseña.</DialogDescription>
                </DialogHeader>
                <form className="space-y-4" onSubmit={handled(() => { if (!busy) void sendLink(); })} noValidate>
                    <label className="block text-sm font-medium" htmlFor={`${id}-email`}>Correo
                        <input id={`${id}-email`} type="email" autoComplete="username" value={email} maxLength={254} autoFocus
                            onChange={event => { setEmail(event.target.value); setMessage(''); }} className={inputClass} aria-invalid={failed || undefined} />
                    </label>
                    {message && <p role={failed ? 'alert' : 'status'} className={`text-sm ${failed ? 'text-destructive' : 'text-muted-foreground'}`}>{message}</p>}
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setMode('closed')}>Cancelar</Button>
                        <Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar enlace'}</Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>

        <Dialog open={mode === 'reset'} onOpenChange={value => !value && setMode('closed')}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Nueva contraseña</DialogTitle>
                    <DialogDescription>Debe tener entre 8 y 72 caracteres. Al guardarla se cierran las sesiones abiertas de tu cuenta.</DialogDescription>
                </DialogHeader>
                {token ? (
                    <form className="space-y-4" onSubmit={handled(() => { if (!busy) void saveNew(); })} noValidate>
                        <label className="block text-sm font-medium" htmlFor={`${id}-next`}>Nueva contraseña
                            <input id={`${id}-next`} type={visible ? 'text' : 'password'} autoComplete="new-password" value={next} maxLength={72} autoFocus
                                onChange={event => { setNext(event.target.value); setMessage(''); }} className={inputClass} />
                        </label>
                        <label className="block text-sm font-medium" htmlFor={`${id}-confirmation`}>Confirmar nueva contraseña
                            <input id={`${id}-confirmation`} type={visible ? 'text' : 'password'} autoComplete="new-password" value={confirmation} maxLength={72}
                                onChange={event => { setConfirmation(event.target.value); setMessage(''); }} className={inputClass}
                                aria-invalid={mismatch || undefined} aria-describedby={mismatch ? `${id}-mismatch` : undefined} />
                        </label>
                        {mismatch && <p id={`${id}-mismatch`} className="text-sm text-destructive">Las contraseñas no coinciden.</p>}
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} /> Mostrar contraseñas
                        </label>
                        {message && <p role={failed ? 'alert' : 'status'} className={`text-sm ${failed ? 'text-destructive' : 'text-muted-foreground'}`}>{message}</p>}
                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setMode('closed')}>Cancelar</Button>
                            <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar contraseña'}</Button>
                        </div>
                    </form>
                ) : (
                    <div className="space-y-4">
                        <p role="alert" className="text-sm text-destructive">{message || 'El enlace no es válido o ya se usó.'}</p>
                        <div className="flex justify-end">
                            <Button type="button" onClick={() => open('request')}>Pedir otro enlace</Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    </div>;
}
