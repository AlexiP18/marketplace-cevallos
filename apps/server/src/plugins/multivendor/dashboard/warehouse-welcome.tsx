import { api, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, useAuth, useChannel } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Check, Loader2, MousePointerClick } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import '../../shared/dashboard/dialog-frame.css';
import { requestTour } from '../../shared/dashboard/guided-tour';
import { WELCOME_STEP_TOURS } from './warehouse-tours';

const welcomeQuery = `query WarehouseWelcome { warehouseWelcome { show businessName } }`;
const completeMutation = `mutation CompleteWarehouseWelcome { completeWarehouseWelcome }`;
/** Evento para volver a abrir la guía (botón «Guía de inicio» de Mi almacén). */
export const OPEN_WAREHOUSE_WELCOME = 'calzarte:open-warehouse-welcome';
/** «Ver más tarde» la cierra hasta el siguiente inicio de sesión del navegador. */
export const welcomeLaterKey = (userId: string, channelId: string) => `calzarte:warehouse-welcome-later:${userId}:${channelId}`;

export type WelcomeStep = { title: string; text: string; tasks: string[]; links: Array<{ to: string; label: string }>; optional?: boolean };

/** ECOMM-195: pasos para dejar listo el taller la primera vez, en el orden en que conviene hacerlos. */
export const WELCOME_STEPS: WelcomeStep[] = [
    {
        title: 'Revisa los datos de tu almacén',
        text: 'Son los datos con los que te registraste. Los compradores y el GAD los usan para contactarte y para tus cobros.',
        tasks: ['Confirma el nombre, la dirección y el enlace de Google Maps.', 'Revisa el celular de contacto y el WhatsApp.', 'Completa las cuentas bancarias para recibir tus pagos.'],
        links: [{ to: '/my-warehouse', label: 'Ir a Mi almacén' }],
    },
    {
        title: 'Arma tu página en la tienda',
        text: 'Es lo primero que ve un comprador cuando entra a tu taller.',
        tasks: ['Sube tu logo y una foto de portada.', 'Elige los colores y escribe una presentación corta.', 'Indica tu horario de atención.'],
        links: [{ to: '/my-storefront', label: 'Ir a Página en la tienda' }],
    },
    {
        title: 'Configura tus cobros',
        text: 'Además de la transferencia, puedes recibir pagos con billeteras digitales.',
        tasks: ['Agrega cada billetera con su código QR o su enlace de pago.'],
        links: [{ to: '/digital-wallets', label: 'Ir a Cobros' }],
    },
    {
        title: 'Define cómo envías',
        text: 'Decide si participas en el envío comunitario con otros talleres y revisa el peso de tus pares.',
        tasks: ['Activa o desactiva el envío comunitario.', 'Revisa los métodos de envío disponibles.'],
        links: [{ to: '/shipping', label: 'Ir a Envíos' }],
    },
    {
        title: 'Prepara tu catálogo',
        text: 'En la ficha del producto, cada lista tiene «Administrar» para dejar solo lo que usa tu taller.',
        tasks: ['Crea tu paleta de colores con «Administrar colores».', 'Ajusta capelladas, suelas y rangos de talla.', 'Revisa tu tabla de tallas.'],
        links: [{ to: '/products/new', label: 'Crear un producto' }, { to: '/my-size-chart', label: 'Ir a Tabla de tallas' }],
    },
    {
        title: 'Publica tu primer producto',
        text: 'Un producto necesita nombre, código, fotos, clasificación, al menos una combinación de color y sus precios. Al guardarlo, crea sus variantes por color y talla.',
        tasks: ['Completa la ficha y guárdala.', 'Crea las variantes desde «Gestionar variantes».'],
        links: [{ to: '/products/new', label: 'Crear un producto' }],
    },
    {
        title: 'Recibe e identifica tus pares',
        text: 'Registra los pares que ingresan a bodega y ubícalos en perchas; después imprime sus etiquetas.',
        tasks: ['Registra la primera recepción.', 'Diseña e imprime las etiquetas con código QR.'],
        links: [{ to: '/warehouse/receipts', label: 'Ir a Recepción y perchas' }, { to: '/etiquetas', label: 'Ir a Etiquetas' }],
    },
    {
        title: 'Invita a tu equipo',
        text: 'Si alguien te ayuda en bodega o con los despachos, créale su propio usuario con los permisos que necesita.',
        tasks: ['Crea un usuario por persona; nadie comparte tu contraseña.'],
        links: [{ to: '/warehouse-users', label: 'Ir a Usuarios del almacén' }],
        optional: true,
    },
];

/**
 * ECOMM-195: guía de bienvenida del almacenista. Se abre sola la primera vez que el dueño del taller entra (el servidor
 * decide con `warehouseWelcome.show`), y no al superadministrador ni a los usuarios del almacén. «Terminar» o «No volver
 * a mostrar» la marcan como vista; «Ver más tarde» o ir a una página la cierran hasta el siguiente inicio de sesión.
 */
export function WarehouseWelcome({ children }: { children: ReactNode }) {
    const { user, isAuthenticated } = useAuth();
    const { activeChannel } = useChannel();
    const userId = user?.id ? String(user.id) : '';
    const channelId = activeChannel?.id ? String(activeChannel.id) : '';
    const [open, setOpen] = useState(false);
    const [businessName, setBusinessName] = useState<string | null>(null);
    const [step, setStep] = useState(0);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isAuthenticated || !userId || !channelId) return;
        let cancelled = false;
        (api.query(welcomeQuery) as Promise<{ warehouseWelcome: { show: boolean; businessName: string | null } }>)
            .then(({ warehouseWelcome }) => {
                if (cancelled) return;
                setBusinessName(warehouseWelcome.businessName);
                if (warehouseWelcome.show && sessionStorage.getItem(welcomeLaterKey(userId, channelId)) !== '1') {
                    setStep(0);
                    setOpen(true);
                }
            })
            .catch(() => undefined);
        return () => { cancelled = true; };
    }, [isAuthenticated, userId, channelId]);

    useEffect(() => {
        const reopen = () => { setStep(0); setError(''); setOpen(true); };
        window.addEventListener(OPEN_WAREHOUSE_WELCOME, reopen);
        return () => window.removeEventListener(OPEN_WAREHOUSE_WELCOME, reopen);
    }, []);

    const later = useCallback(() => {
        if (userId && channelId) sessionStorage.setItem(welcomeLaterKey(userId, channelId), '1');
        setOpen(false);
    }, [userId, channelId]);

    async function complete() {
        if (saving) return;
        setSaving(true);
        setError('');
        try {
            await api.mutate(completeMutation, {});
            setOpen(false);
        } catch {
            setError('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
        } finally {
            setSaving(false);
        }
    }

    const current = WELCOME_STEPS[step];
    const last = step === WELCOME_STEPS.length - 1;
    return <>
        {children}
        {open && <Dialog open onOpenChange={next => { if (!next) later(); }}>
            <DialogContent className="dialog-fixed-frame sm:max-w-3xl" data-warehouse-welcome>
                <DialogHeader>
                    <DialogTitle className="text-xl font-semibold">{businessName ? `Bienvenido a ${businessName}` : 'Bienvenido a tu almacén'}</DialogTitle>
                    <DialogDescription>Ocho pasos para dejar listo tu taller. Puedes hacerlos en cualquier orden y volver a esta guía desde Mi almacén.</DialogDescription>
                    {/* ECOMM-196: recorrido por el menú y la barra superior, sobre la interfaz real. */}
                    <div>
                        <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => { later(); requestTour('panel'); }}>
                            <MousePointerClick className="size-4" aria-hidden="true" />Recorrer el panel
                        </Button>
                    </div>
                </DialogHeader>
                <div className="grid gap-6 sm:grid-cols-[13rem_minmax(0,1fr)]">
                    <nav aria-label="Pasos de la guía">
                        <ol className="space-y-1">
                            {WELCOME_STEPS.map((item, index) => <li key={item.title}>
                                <button type="button" onClick={() => setStep(index)} aria-current={index === step ? 'step' : undefined}
                                    className={`flex min-h-8 w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${index === step ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground'}`}>
                                    <span className={`mt-px flex size-5 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums ${index === step ? 'border-foreground' : ''}`} aria-hidden="true">{index + 1}</span>
                                    <span className="min-w-0">{item.title}{item.optional ? <span className="text-xs font-normal"> (opcional)</span> : null}</span>
                                </button>
                            </li>)}
                        </ol>
                    </nav>
                    <section aria-labelledby="welcome-step-title" aria-live="polite" className="min-w-0 space-y-4">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Paso {step + 1} de {WELCOME_STEPS.length}{current.optional ? ' · opcional' : ''}</p>
                        <h2 id="welcome-step-title" className="text-2xl font-semibold leading-tight">{current.title}</h2>
                        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{current.text}</p>
                        <ul className="space-y-2">
                            {current.tasks.map(task => <li key={task} className="flex items-start gap-2 text-sm">
                                <Check className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />{task}
                            </li>)}
                        </ul>
                        <div className="flex flex-wrap gap-2">
                            {/* ECOMM-196: recorrido guiado sobre la página real del paso. */}
                            {current.links.flatMap(link => WELCOME_STEP_TOURS[link.to] ? [WELCOME_STEP_TOURS[link.to]] : []).slice(0, 1).map(tour =>
                                <Button key={tour} size="sm" className="h-9" onClick={() => { later(); requestTour(tour); }}>
                                    <MousePointerClick className="size-4" aria-hidden="true" />Mostrarme cómo
                                </Button>)}
                            {current.links.map(link => <Button key={link.to} variant="outline" size="sm" className="h-9" render={<Link to={link.to as never} onClick={later} />}>
                                {link.label}<ArrowRight className="size-4" aria-hidden="true" />
                            </Button>)}
                        </div>
                        {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
                    </section>
                </div>
                <DialogFooter className="sm:justify-between">
                    <Button type="button" variant="ghost" onClick={() => void complete()}>No volver a mostrar</Button>
                    <div className="flex flex-col-reverse gap-2 sm:flex-row">
                        <Button type="button" variant="outline" onClick={later}>Ver más tarde</Button>
                        {step > 0 && <Button type="button" variant="outline" onClick={() => setStep(step - 1)}><ArrowLeft className="size-4" aria-hidden="true" />Anterior</Button>}
                        {last
                            ? <Button type="button" onClick={() => void complete()} aria-busy={saving || undefined}>
                                {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}Terminar
                            </Button>
                            : <Button type="button" onClick={() => setStep(step + 1)}>Siguiente<ArrowRight className="size-4" aria-hidden="true" /></Button>}
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>}
    </>;
}
