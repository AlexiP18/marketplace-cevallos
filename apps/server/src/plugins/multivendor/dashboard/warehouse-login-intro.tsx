import { useAuth } from '@vendure/dashboard';
import { Store } from 'lucide-react';

export function MarketplaceLoginBrand() {
    return <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><Store className="size-7" aria-hidden="true" /></span>
        <div><p className="text-xl font-semibold tracking-tight">Cevallos</p><p className="mt-1 text-xs font-medium uppercase tracking-widest text-muted-foreground">Marketplace de calzado</p></div>
    </div>;
}

export function MarketplaceToolbarBrand() {
    return <span className="flex items-center gap-2 text-primary" aria-label="Cevallos, marketplace de calzado"><Store className="size-5" aria-hidden="true" /><span className="hidden text-xs font-semibold tracking-wide lg:inline">CEVALLOS</span></span>;
}

export function WarehouseLoginIntro() {
    const { authenticationError } = useAuth();
    return <div className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Bienvenido a tu administración</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Ingresa con el correo y contraseña de tu cuenta para continuar.</p>
        {authenticationError && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">No pudimos iniciar sesión. Revisa tus credenciales. Si tu cuenta está desactivada, contacta al administrador de tu almacén.</p>}
    </div>;
}
