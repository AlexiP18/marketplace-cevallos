import { useAuth } from '@vendure/dashboard';

export function MarketplaceLoginBrand() {
    return <div className="mx-auto w-fit rounded-xl bg-white p-4">
        <img src="/dashboard/brand/calzarte-vertical.svg" alt="CalzArte — GAD Cevallos Hub" width={1253} height={1238} className="h-auto w-40" />
    </div>;
}

export function MarketplaceToolbarBrand() {
    return <span className="inline-flex items-center rounded-md bg-white p-1.5">
        <img src="/dashboard/brand/calzarte-box.svg" alt="CalzArte" width={942} height={1087} className="h-7 w-auto sm:hidden" />
        <img src="/dashboard/brand/calzarte-wordmark.svg" alt="CalzArte — GAD Cevallos Hub" width={1320} height={379} className="hidden h-auto w-28 sm:block" />
    </span>;
}

export function WarehouseLoginIntro() {
    const { authenticationError } = useAuth();
    return <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Bienvenido a tu administración</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Ingresa con el correo y contraseña de tu cuenta para continuar.</p>
        {authenticationError && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">No pudimos iniciar sesión. Revisa tus credenciales. Si tu cuenta está desactivada, contacta al administrador de tu almacén.</p>}
    </div>;
}
