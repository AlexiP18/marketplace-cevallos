import { useAuth, useChannel } from '@vendure/dashboard';
import { useRouter, useRouterState } from '@tanstack/react-router';
import { forwardRef, useEffect, useState, type ReactNode } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';
import { isSuperadmin, landingAfterAccountSwitch, landingPath, superadminCanVisit, superadminVisibleSections, warehouseCanVisit } from './superadmin-scope';

export function superadminSectionIcon(id: string, Icon?: LucideIcon): LucideIcon | undefined {
    if (superadminVisibleSections.has(id)) return Icon;
    const SectionIcon = forwardRef<SVGSVGElement, LucideProps>((props, ref) => {
        const { channels } = useAuth();
        const hidden = isSuperadmin(channels) || undefined;
        return Icon ? <Icon {...props} ref={ref} data-superadmin-hidden={hidden} /> : <svg {...props} ref={ref} data-superadmin-hidden={hidden} />;
    });
    return SectionIcon;
}

const LAST_ADMINISTRATOR_KEY = 'calzarte-dashboard-last-administrator';

function readLastAdministrator() {
    try { return localStorage.getItem(LAST_ADMINISTRATOR_KEY); } catch { return null; }
}

function writeLastAdministrator(id: string) {
    try { localStorage.setItem(LAST_ADMINISTRATOR_KEY, id); return true; } catch { return false; }
}

export function SuperadminDashboardScope({ children }: { children: ReactNode }) {
    const { channels, user } = useAuth();
    const { activeChannel, setActiveChannel } = useChannel();
    const superadmin = isSuperadmin(channels);
    const warehouse = !!channels?.length && !superadmin;
    const defaultChannel = channels?.find(channel => channel.code === '__default_channel__');
    useEffect(() => {
        document.documentElement.toggleAttribute('data-superadmin-dashboard', superadmin);
        document.documentElement.toggleAttribute('data-warehouse-dashboard', warehouse);
        return () => {
            document.documentElement.removeAttribute('data-superadmin-dashboard');
            document.documentElement.removeAttribute('data-warehouse-dashboard');
        };
    }, [superadmin, warehouse]);
    useEffect(() => {
        if (superadmin && defaultChannel && activeChannel?.id !== defaultChannel.id) setActiveChannel(defaultChannel.id);
    }, [superadmin, defaultChannel?.id, activeChannel?.id, setActiveChannel]);
    const router = useRouter();
    const path = useRouterState({ select: state => state.location.pathname });
    const base = router.basepath === '/' ? '' : router.basepath.replace(/\/$/, '');
    const relativePath = base && (path === base || path.startsWith(`${base}/`)) ? path.slice(base.length) || '/' : path;
    // El login de Vendure navega al `?redirect=` de la sesión anterior; si entró otra cuenta, se recarga
    // directamente en su destino. La recarga también descarta la caché y preferencias de la cuenta previa.
    const [switchingAccount, setSwitchingAccount] = useState(false);
    useEffect(() => {
        if (!user?.id) return;
        const destination = landingAfterAccountSwitch(readLastAdministrator(), user.id, channels);
        if (!writeLastAdministrator(user.id) || !destination) return;
        setSwitchingAccount(true);
        window.location.replace(`${base}${destination}`);
    }, [user?.id]);
    useEffect(() => {
        const destination = landingPath(channels);
        if (relativePath === '/' && destination) void router.navigate({ to: destination });
    }, [channels, relativePath, router]);
    if (switchingAccount) return null;
    if (superadmin && !superadminCanVisit(relativePath)) return <UnavailableSection reason="La gestión de esta sección corresponde a los almacenes." />;
    if (warehouse && !warehouseCanVisit(relativePath)) return <UnavailableSection reason="Esta sección corresponde a la administración de la plataforma. Los datos de tu almacén están en Multivendedor › Mi almacén." />;
    return children;
}

function UnavailableSection({ reason }: { reason: string }) {
    return <div className="p-6"><h1 className="text-xl font-semibold">Sección no disponible</h1><p className="mt-2 text-muted-foreground">{reason}</p></div>;
}
