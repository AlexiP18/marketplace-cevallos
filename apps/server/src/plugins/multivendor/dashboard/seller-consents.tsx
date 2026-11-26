import { api, Card, CardContent, CardDescription, CardHeader, CardTitle, useQuery } from '@vendure/dashboard';
import { ShieldCheck, ShieldAlert } from 'lucide-react';

const consentsQuery = `query SellerProfileConsents($id: ID!) {
    sellerProfileConsents(sellerProfileId: $id) {
        id documentTitle documentVersion documentHash acceptedAt clientAcceptedAt ipAddress userAgent evidenceHash verified subjectEmail subjectRuc
    }
}`;
type Consent = {
    id: string; documentTitle: string; documentVersion: string; documentHash: string; acceptedAt: string; clientAcceptedAt: string | null;
    ipAddress: string | null; userAgent: string | null; evidenceHash: string; verified: boolean; subjectEmail: string; subjectRuc: string;
};

const when = (value: string) => new Date(value).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'medium' });

/**
 * ECOMM-134: aceptaciones de términos y tratamiento de datos del registro, para revisarlas al aprobar. «Verificada»
 * significa que la huella recalculada con los datos guardados coincide con la registrada.
 */
export function SellerConsentsCard({ sellerProfileId }: { sellerProfileId: string }) {
    const { data, isLoading, error } = useQuery({
        queryKey: ['seller-profile-consents', sellerProfileId],
        queryFn: () => api.query<{ sellerProfileConsents: Consent[] }>(consentsQuery, { id: sellerProfileId }),
    });
    const consents = data?.sellerProfileConsents ?? [];
    return (
        <Card>
            <CardHeader>
                <CardTitle>Consentimientos del registro</CardTitle>
                <CardDescription>Términos y tratamiento de datos aceptados al registrar el taller, con su huella digital.</CardDescription>
            </CardHeader>
            <CardContent>
                {isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
                {error && <p className="text-sm text-destructive">No se pudieron cargar los consentimientos.</p>}
                {!isLoading && !error && consents.length === 0 && (
                    <p className="text-sm text-muted-foreground">Sin aceptaciones registradas: el taller se registró antes de ECOMM-134 o desde el dashboard.</p>
                )}
                <ul className="space-y-3">
                    {consents.map(consent => (
                        <li key={consent.id} className="rounded-md border p-3 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-medium">{consent.documentTitle} <span className="text-muted-foreground">· versión {consent.documentVersion}</span></p>
                                {consent.verified
                                    ? <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><ShieldCheck className="h-4 w-4" />Verificada</span>
                                    : <span className="inline-flex items-center gap-1 text-destructive"><ShieldAlert className="h-4 w-4" />La huella no coincide</span>}
                            </div>
                            <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
                                <dt className="text-muted-foreground">Aceptado (servidor)</dt><dd>{when(consent.acceptedAt)}</dd>
                                <dt className="text-muted-foreground">Casilla marcada (navegador)</dt><dd>{consent.clientAcceptedAt ? when(consent.clientAcceptedAt) : '—'}</dd>
                                <dt className="text-muted-foreground">Titular</dt><dd>{consent.subjectEmail} · RUC {consent.subjectRuc}</dd>
                                <dt className="text-muted-foreground">IP</dt><dd>{consent.ipAddress ?? '—'}</dd>
                                <dt className="text-muted-foreground">Navegador</dt><dd className="break-all">{consent.userAgent ?? '—'}</dd>
                                <dt className="text-muted-foreground">Huella del documento</dt><dd className="break-all font-mono">{consent.documentHash}</dd>
                                <dt className="text-muted-foreground">Huella de la aceptación</dt><dd className="break-all font-mono">{consent.evidenceHash}</dd>
                            </dl>
                        </li>
                    ))}
                </ul>
            </CardContent>
        </Card>
    );
}
