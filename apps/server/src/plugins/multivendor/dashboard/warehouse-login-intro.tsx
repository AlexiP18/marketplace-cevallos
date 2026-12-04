import { toast, useAuth } from '@vendure/dashboard';
import { useEffect } from 'react';

export function MarketplaceLoginBrand() {
    return <div className="calzarte-login-brand mx-auto w-fit rounded-xl bg-white px-6 py-4">
        <img src="/dashboard/brand/calzarte-wordmark.svg" alt="CalzArte — GAD Cevallos Hub" width={1320} height={379} className="h-auto w-52" />
    </div>;
}

export function MarketplaceToolbarBrand() {
    return <span className="calzarte-toolbar-brand inline-flex items-center rounded-lg bg-white px-2.5 py-1.5">
        <img src="/dashboard/brand/calzarte-box.svg" alt="CalzArte" width={942} height={1087} className="h-7 w-auto sm:hidden" />
        <img src="/dashboard/brand/calzarte-wordmark.svg" alt="CalzArte — GAD Cevallos Hub" width={1320} height={379} className="hidden h-auto w-28 sm:block" />
    </span>;
}

/**
 * ECOMM-148: el formulario de login de Vendure muestra el error con `toast.error` en un efecto que se repite cuando
 * termina la verificación, así que el mismo aviso salía dos veces. Mientras la pantalla de login está abierta, los
 * avisos de error con el mismo texto comparten un id y el segundo reemplaza al primero. Al salir se restaura.
 */
function useSingleLoginErrorToast() {
    useEffect(() => {
        const original = toast.error;
        toast.error = ((message, data) =>
            original(message, typeof message === 'string' && data?.id === undefined ? { ...data, id: `login-error:${message}` } : data)) as typeof toast.error;
        return () => { toast.error = original; };
    }, []);
}

export function WarehouseLoginIntro() {
    const { authenticationError } = useAuth();
    useSingleLoginErrorToast();
    return <div className="calzarte-login-intro space-y-3 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">GAD Cevallos Hub</p>
        <h1 className="text-2xl font-semibold tracking-tight">Tu espacio de gestión</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Ingresa con el correo y contraseña de tu cuenta para continuar.</p>
        {authenticationError && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">No pudimos iniciar sesión. Revisa tus credenciales. Si tu cuenta está desactivada, contacta al administrador de tu almacén.</p>}
    </div>;
}
