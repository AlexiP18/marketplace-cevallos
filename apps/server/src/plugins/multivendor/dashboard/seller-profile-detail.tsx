import { DIGITAL_WALLETS } from '../digital-wallets';
import { SellerConsentsCard } from './seller-consents';
import { SellerStatusDialog, type StatusAction } from './seller-status-dialog';
import { useState } from 'react';
import {
    DashboardRouteDefinition,
    Badge,
    api,
    useQuery,
    useMutation,
    useQueryClient,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Button,
    PermissionGuard,
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from '@vendure/dashboard';
import { graphql } from '@/gql';
import { Link, useParams } from '@tanstack/react-router';
import { CheckCircle, XCircle, Ban, ExternalLink, Lock, ShieldAlert, Building2, Receipt, UserRound, Landmark, FileCheck2, Server } from 'lucide-react';
import { activeSalesBlock } from '../active-sales';
import { routeParams } from '../../shared/dashboard/routes';
import { showActionToast } from '../../shared/dashboard/action-toast';

export const sellerPhotoQuery = `query SellerAdministratorPhoto($id: ID!) { sellerProfile(id: $id) { administratorPhoto { id preview } } }`;

export const sellerProfileDetailDocument = graphql(`
    query SellerProfileDetail($id: ID!) {
        sellerProfile(id: $id) {
            id
            createdAt
            updatedAt
            businessName
            slug
            address
            contactPhone
            socialLinks {
                facebook
                instagram
                tiktok
                whatsapp
                website
                googleMaps
            }
            obligadoContabilidad
            ruc
            taxContactPhone
            regimenSri
            calificacionArtesanalJnda
            adminFirstName
            adminLastName
            adminEmail
            adminPhone
            paymentModalities {
                paypal
                transferenciaBancaria
                pagoEnLocal
                billeterasDigitales
            }
            primaryBankAccount {
                bankName
                accountType
                accountNumber
                accountHolderName
                accountHolderId
            }
            hasSecondaryAccount
            secondaryBankAccount {
                bankName
                accountType
                accountNumber
                accountHolderName
                accountHolderId
            }
            status
            rejectionReason
            activeSales
            logo {
                id
                preview
            }
            seller {
                id
                name
            }
            channel {
                id
                code
                token
            }
            administrator {
                id
                firstName
                lastName
                emailAddress
            }
        }
    }
`);

const approveSellerProfileMutation = graphql(`
    mutation ApproveSellerProfile($id: ID!) {
        approveSellerProfile(id: $id) {
            id
            status
        }
    }
`);

const rejectSellerProfileMutation = graphql(`
    mutation RejectSellerProfile($id: ID!, $reason: String) {
        rejectSellerProfile(id: $id, reason: $reason) {
            id
            status
        }
    }
`);

const suspendSellerProfileMutation = graphql(`
    mutation SuspendSellerProfile($id: ID!, $reason: String) {
        suspendSellerProfile(id: $id, reason: $reason) {
            id
            status
        }
    }
`);

function StatusBadge({ status }: { status: string }) {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
        ACTIVE: 'default',
        PENDING_APPROVAL: 'secondary',
        REJECTED: 'destructive',
        SUSPENDED: 'outline',
        BLOCKED: 'destructive',
    };
    const labels: Record<string, string> = {
        ACTIVE: 'Activo',
        PENDING_APPROVAL: 'Pendiente de aprobación',
        REJECTED: 'Rechazado',
        SUSPENDED: 'Suspendido',
        BLOCKED: 'Bloqueado (3 strikes)',
    };
    return <Badge variant={variants[status] ?? 'secondary'}>{labels[status] ?? status}</Badge>;
}

function LabeledField({ label, value }: { label: string; value?: string | null | boolean }) {
    const displayValue = typeof value === 'boolean' ? (value ? 'Sí' : 'No') : (value || '—');
    return (
        <div className="min-w-0 space-y-1">
            <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
            <dd className="text-sm break-words">{displayValue}</dd>
        </div>
    );
}

type SocialLinks = { facebook?: string | null; instagram?: string | null; tiktok?: string | null; whatsapp?: string | null; website?: string | null; googleMaps?: string | null };

/** Enlace de una red social: solo https; WhatsApp se abre con wa.me. */
function socialHref(key: keyof SocialLinks, value: string) {
    if (key === 'whatsapp') {
        const digits = value.replace(/\D/g, '');
        return digits.length === 10 && digits.startsWith('0') ? `https://wa.me/593${digits.slice(1)}` : null;
    }
    return /^https:\/\/[^\s]+$/i.test(value) ? value : null;
}

/**
 * ECOMM-137: redes sociales en su propio bloque, una por fila y recortadas. Antes compartían la cuadrícula de dos
 * columnas con los demás datos y las direcciones largas se montaban hacia la derecha.
 */
function SocialLinksList({ links }: { links: SocialLinks | null | undefined }) {
    const items = ([['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok'], ['whatsapp', 'WhatsApp'], ['website', 'Sitio web'], ['googleMaps', 'Google Maps']] as const)
        .map(([key, label]) => ({ key, label, value: links?.[key]?.trim() ?? '' }))
        .filter(item => item.value);
    if (!items.length) return <p className="text-sm text-muted-foreground">Sin redes sociales registradas.</p>;
    return (
        <ul className="divide-y rounded-md border" data-social-links>
            {items.map(item => {
                const href = socialHref(item.key, item.value);
                return (
                    <li key={item.key} className="grid min-w-0 grid-cols-[7rem_minmax(0,1fr)] items-center gap-2 px-3 py-2 text-sm">
                        <span className="font-medium text-muted-foreground">{item.label}</span>
                        {href
                            ? <a href={href} target="_blank" rel="noopener noreferrer" title={item.value} className="flex min-w-0 items-center gap-1 text-primary hover:underline">
                                <span className="truncate">{item.value}</span><ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
                            </a>
                            : <span className="truncate" title={item.value}>{item.value}</span>}
                    </li>
                );
            })}
        </ul>
    );
}

function PaymentBadge({ label, enabled }: { label: string; enabled: boolean }) {
    return (
        <Badge variant={enabled ? 'default' : 'outline'} className="mr-1">
            {label}
        </Badge>
    );
}

const regimenLabels: Record<string, string> = {
    GENERAL: 'General',
    RIMPE_EMPRENDEDOR: 'RIMPE Emprendedor',
    RIMPE_NEGOCIO_POPULAR: 'RIMPE Negocio Popular',
    OTRO: 'Otro',
};

const accountTypeLabels: Record<string, string> = {
    AHORROS: 'Ahorros',
    CORRIENTE: 'Corriente',
};

function SellerProfileDetailPage() {
    const { id } = useParams({ strict: false }) as { id: string };
    const queryClient = useQueryClient();

    const { data, isLoading } = useQuery({
        queryKey: ['sellerProfile', id],
        queryFn: () => api.query(sellerProfileDetailDocument, { id }),
    });

    const photo = useQuery({ queryKey: ['seller-administrator-photo', id], queryFn: () => api.query<{ sellerProfile: { administratorPhoto: { id: string; preview: string } | null } | null }>(sellerPhotoQuery, { id }) });

    const approveMutation = useMutation({
        mutationFn: () => api.mutate(approveSellerProfileMutation, { id }),
        onSuccess: () => {
            showActionToast('Perfil de vendedor aprobado.', 'success');
            queryClient.invalidateQueries({ queryKey: ['sellerProfile', id] });
        },
        onError: cause => {
            showActionToast(cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : 'No se pudo aprobar el perfil.', 'error');
        },
    });

    // ECOMM-137: el motivo se escribe en un modal (antes, una ventana del navegador).
    const [statusAction, setStatusAction] = useState<StatusAction | null>(null);
    const statusMutation = useMutation({
        mutationFn: ({ action, reason }: { action: StatusAction; reason: string }) =>
            api.mutate(action === 'reject' ? rejectSellerProfileMutation : suspendSellerProfileMutation, { id, reason }),
        onSuccess: () => {
            setStatusAction(null);
            queryClient.invalidateQueries({ queryKey: ['sellerProfile', id] });
        },
    });
    const openStatus = (action: StatusAction) => { statusMutation.reset(); setStatusAction(action); };
    const statusFailure = statusMutation.error instanceof Error ? statusMutation.error.message.replace(/^GraphQL Request Error:\s*/, '') : '';

    if (isLoading) {
        return <div className="p-6">Cargando...</div>;
    }

    const profile = data?.sellerProfile;
    if (!profile) {
        return <div className="p-6">Perfil de vendedor no encontrado</div>;
    }

    // ECOMM-162: con ventas en curso no se puede suspender ni editar el taller; el servidor también lo rechaza.
    const editBlocked = activeSalesBlock(profile.activeSales, 'edit', profile.businessName);
    const suspendBlocked = activeSalesBlock(profile.activeSales, 'suspend', profile.businessName);

    return (
        <div className="space-y-6 p-6">
            {/* Encabezado */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-4">
                    {profile.logo && (
                        <img
                            src={profile.logo.preview + '?preset=tiny'}
                            alt={profile.businessName}
                            className="h-16 w-16 rounded-lg object-cover"
                        />
                    )}
                    <div>
                        <h1 className="text-2xl font-bold">{profile.businessName}</h1>
                        <p className="text-muted-foreground">/{profile.slug}</p>
                    </div>
                    <StatusBadge status={profile.status} />
                </div>
                <div className="flex gap-2">
                    <PermissionGuard requires="SuperAdmin">{editBlocked
                        ? <Button variant="outline" disabled title={editBlocked} aria-describedby="active-sales-notice"><Lock className="mr-2 h-4 w-4" />Editar datos</Button>
                        : <Button variant="outline" render={<Link to="/seller-profiles/$id/edit" params={routeParams({ id: String(id) })} />}>Editar datos</Button>}</PermissionGuard>
                    {profile.status === 'PENDING_APPROVAL' && (
                        <>
                            <Button
                                variant="default"
                                onClick={() => approveMutation.mutate()}
                                disabled={approveMutation.isPending}
                            >
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Aprobar
                            </Button>
                            <Button
                                variant="destructive"
                                onClick={() => openStatus('reject')}
                                disabled={statusMutation.isPending}
                            >
                                <XCircle className="mr-2 h-4 w-4" />
                                Rechazar
                            </Button>
                        </>
                    )}
                    {/* ECOMM-152: el acceso de un taller con 3 strikes se restituye desde Reputación. */}
                    {profile.status === 'BLOCKED' && (
                        <Button variant="outline" render={<Link to="/reputation" search={routeParams({ taller: String(id) })} />}>
                            <ShieldAlert className="mr-2 h-4 w-4" />
                            Ver en Reputación
                        </Button>
                    )}
                    {profile.status === 'ACTIVE' && (
                        <Button
                            variant="outline"
                            onClick={() => openStatus('suspend')}
                            disabled={statusMutation.isPending || Boolean(suspendBlocked)}
                            title={suspendBlocked ?? undefined}
                            aria-describedby={suspendBlocked ? 'active-sales-notice' : undefined}
                        >
                            {suspendBlocked ? <Lock className="mr-2 h-4 w-4" /> : <Ban className="mr-2 h-4 w-4" />}
                            Suspender
                        </Button>
                    )}
                </div>
            </div>

            {profile.activeSales > 0 && (
                <PermissionGuard requires="SuperAdmin">
                    <div id="active-sales-notice" role="note" className="flex items-start gap-3 rounded-md border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100" data-active-sales-notice>
                        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div>
                            <p className="font-medium">{profile.activeSales === 1 ? '1 venta en curso' : `${profile.activeSales} ventas en curso`}: suspender y editar datos están bloqueados.</p>
                            <p className="mt-0.5">{profile.status === 'ACTIVE' ? suspendBlocked : editBlocked}</p>
                        </div>
                    </div>
                </PermissionGuard>
            )}

            <SellerStatusDialog action={statusAction} businessName={profile.businessName} busy={statusMutation.isPending} failure={statusFailure}
                onClose={() => setStatusAction(null)} onConfirm={reason => statusAction && statusMutation.mutate({ action: statusAction, reason })} />

            {profile.rejectionReason && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4">
                    <p className="whitespace-pre-line text-sm font-medium text-destructive">
                        Motivo: {profile.rejectionReason}
                    </p>
                </div>
            )}

            {/* ECOMM-197: la información del vendedor va en pestañas en lugar de bloques. */}
            <Tabs defaultValue="business">
                <TabsList className="h-auto max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto" aria-label="Secciones del vendedor">
                    <TabsTrigger value="business" className="h-8 flex-none gap-1.5"><Building2 className="size-4" aria-hidden="true" />Negocio</TabsTrigger>
                    <TabsTrigger value="tax" className="h-8 flex-none gap-1.5"><Receipt className="size-4" aria-hidden="true" />Tributación</TabsTrigger>
                    <TabsTrigger value="administrator" className="h-8 flex-none gap-1.5"><UserRound className="size-4" aria-hidden="true" />Administrador</TabsTrigger>
                    <TabsTrigger value="payments" className="h-8 flex-none gap-1.5"><Landmark className="size-4" aria-hidden="true" />Pagos y cuentas</TabsTrigger>
                    <TabsTrigger value="consents" className="h-8 flex-none gap-1.5"><FileCheck2 className="size-4" aria-hidden="true" />Aceptaciones</TabsTrigger>
                    <TabsTrigger value="system" className="h-8 flex-none gap-1.5"><Server className="size-4" aria-hidden="true" />Sistema</TabsTrigger>
                </TabsList>
                <TabsContent value="business" className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Datos del Negocio</CardTitle>
                            <CardDescription>Información general del negocio</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <LabeledField label="Nombre" value={profile.businessName} />
                                <LabeledField label="Slug" value={profile.slug} />
                                <LabeledField label="Dirección" value={profile.address} />
                                <LabeledField label="Teléfono" value={profile.contactPhone} />
                            </dl>
                            <div className="mt-6 space-y-2">
                                <h3 className="text-sm font-semibold">Redes sociales y enlaces</h3>
                                <SocialLinksList links={profile.socialLinks} />
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="tax" className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Datos de Tributación</CardTitle>
                            <CardDescription>Información tributaria y SRI</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <LabeledField label="RUC" value={profile.ruc} />
                                <LabeledField label="Obligado a llevar contabilidad" value={profile.obligadoContabilidad} />
                                <LabeledField label="Régimen SRI" value={regimenLabels[profile.regimenSri] ?? profile.regimenSri} />
                                <LabeledField label="Teléfono tributación" value={profile.taxContactPhone} />
                                <LabeledField label="N° Calificación Artesanal JNDA" value={profile.calificacionArtesanalJnda} />
                            </dl>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="administrator" className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Datos del Propietario / Administrador</CardTitle>
                            <CardDescription>Información del administrador del taller</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {photo.data?.sellerProfile?.administratorPhoto && <img src={photo.data.sellerProfile.administratorPhoto.preview} alt="Foto de perfil del administrador" className="mb-4 h-20 w-20 rounded-full border object-cover" />}
                            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <LabeledField label="Nombres" value={profile.adminFirstName} />
                                <LabeledField label="Apellidos" value={profile.adminLastName} />
                                <LabeledField label="Correo Electrónico" value={profile.adminEmail} />
                                <LabeledField label="Teléfono" value={profile.adminPhone} />
                            </dl>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="payments" className="mt-4 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Modalidades de Pago</CardTitle>
                            <CardDescription>Métodos de pago habilitados</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-wrap gap-2">
                                <PaymentBadge label="PayPal" enabled={profile.paymentModalities.paypal} />
                                <PaymentBadge label="Transferencia Bancaria" enabled={profile.paymentModalities.transferenciaBancaria} />
                                <PaymentBadge label="Pago en Local" enabled={profile.paymentModalities.pagoEnLocal} />
                                {DIGITAL_WALLETS.map(wallet => <PaymentBadge key={wallet.code} label={wallet.name} enabled={profile.paymentModalities.billeterasDigitales.includes(wallet.code)} />)}
                            </div>
                        </CardContent>
                    </Card>
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Cuenta Bancaria Principal</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <LabeledField label="Institución Financiera" value={profile.primaryBankAccount.bankName} />
                                    <LabeledField label="Tipo de Cuenta" value={accountTypeLabels[profile.primaryBankAccount.accountType] ?? profile.primaryBankAccount.accountType} />
                                    <LabeledField label="Número de Cuenta" value={profile.primaryBankAccount.accountNumber} />
                                    <LabeledField label="Titular" value={profile.primaryBankAccount.accountHolderName} />
                                    <LabeledField label="Cédula / RUC Titular" value={profile.primaryBankAccount.accountHolderId} />
                                </dl>
                            </CardContent>
                        </Card>
                        {profile.hasSecondaryAccount && profile.secondaryBankAccount && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Cuenta Bancaria Secundaria</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <LabeledField label="Institución Financiera" value={profile.secondaryBankAccount.bankName} />
                                    <LabeledField label="Tipo de Cuenta" value={accountTypeLabels[profile.secondaryBankAccount.accountType] ?? profile.secondaryBankAccount.accountType} />
                                    <LabeledField label="Número de Cuenta" value={profile.secondaryBankAccount.accountNumber} />
                                    <LabeledField label="Titular" value={profile.secondaryBankAccount.accountHolderName} />
                                    <LabeledField label="Cédula / RUC Titular" value={profile.secondaryBankAccount.accountHolderId} />
                                </dl>
                            </CardContent>
                        </Card>
                    )}
                    </div>
                </TabsContent>
                <TabsContent value="consents" className="mt-4">
                    {/* ECOMM-134: evidencia de las aceptaciones del registro. */}
                    <SellerConsentsCard sellerProfileId={String(profile.id)} />
                </TabsContent>
                <TabsContent value="system" className="mt-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Información del Sistema</CardTitle>
                            <CardDescription>Recursos asociados en Vendure</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <LabeledField label="Seller" value={profile.seller.name} />
                                <LabeledField label="Canal" value={profile.channel.code} />
                                <LabeledField label="Token Canal" value={profile.channel.token} />
                                {profile.administrator && (
                                    <LabeledField
                                        label="Administrador Vendure"
                                        value={`${profile.administrator.firstName} ${profile.administrator.lastName} (${profile.administrator.emailAddress})`}
                                    />
                                )}
                                <LabeledField label="Creado" value={new Date(profile.createdAt).toLocaleString()} />
                                <LabeledField label="Actualizado" value={new Date(profile.updatedAt).toLocaleString()} />
                            </dl>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}

export const sellerProfileDetail: DashboardRouteDefinition = {
    path: '/seller-profiles/$id',
    loader: () => ({
        breadcrumb: [
            { label: 'Vendedores', path: '/seller-profiles' },
            { label: 'Detalle' },
        ],
    }),
    component: () => <SellerProfileDetailPage />,
};
