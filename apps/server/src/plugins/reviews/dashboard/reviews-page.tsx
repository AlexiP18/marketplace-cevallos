import { api, Button, Card, CardContent, type DashboardRouteDefinition, useAuth, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { EyeOff, Eye, MessageSquareText, Star, Store, Footprints } from 'lucide-react';
import { useState } from 'react';
import { isSuperadmin } from '../../shared/dashboard/permissions';
import { REVIEW_LIMITS, type ReviewKind, type ReviewStatus } from '../review-rules';
import { useActionToast } from '../../shared/dashboard/action-toast';

type AdminReview = {
    id: string; kind: ReviewKind; rating: number; title: string; body: string; authorName: string; status: ReviewStatus;
    hiddenReason: string | null; response: string | null; respondedAt: string | null; createdAt: string; productName: string | null; workshopName: string;
};
type Filters = { kind: ReviewKind | ''; status: ReviewStatus | '' };

const PAGE = REVIEW_LIMITS.pageMax;
const listQuery = `query MarketplaceReviews($options: AdminReviewListOptions) { marketplaceReviews(options: $options) {
    totalItems items { id kind rating title body authorName status hiddenReason response respondedAt createdAt productName workshopName } } }`;
const respondMutation = `mutation RespondToReview($id: ID!, $response: String!) { respondToReview(id: $id, response: $response) { id } }`;
const statusMutation = `mutation SetReviewStatus($id: ID!, $status: ReviewStatus!, $reason: String) { setReviewStatus(id: $id, status: $status, reason: $reason) { id } }`;
const reason = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/, '') : fallback);
const field = 'h-9 rounded-md border bg-background px-2 text-sm';
// El dashboard usa `appearance: base-select`: en bloque la flecha baja a otra línea; en flex queda a la derecha.
const selectStyle = { minWidth: '10rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' } as const;

function Stars({ rating }: { rating: number }) {
    return <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} de 5 estrellas`}>
        {[1, 2, 3, 4, 5].map(value => <Star key={value} aria-hidden="true" className={`size-4 ${value <= rating ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground/40'}`} />)}
    </span>;
}

function ReviewCard({ review, canRespond, onChanged }: { review: AdminReview; canRespond: boolean; onChanged: () => Promise<unknown> }) {
    const [mode, setMode] = useState<'idle' | 'respond' | 'hide'>('idle');
    const [text, setText] = useState(review.response ?? '');
    const [hideReason, setHideReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useActionToast(error, setError, 'error');
    const run = async (action: () => Promise<unknown>) => {
        setBusy(true); setError('');
        try { await action(); await onChanged(); setMode('idle'); }
        catch (cause) { setError(reason(cause, 'No se pudo guardar.')); }
        finally { setBusy(false); }
    };
    const hidden = review.status === 'HIDDEN';
    return <Card className={hidden ? 'bg-muted/30' : ''}>
        <CardContent className="space-y-3 pt-5 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <Stars rating={review.rating} />
                        <span className="font-medium">{review.authorName}</span>
                        <span className="text-xs text-muted-foreground">{new Date(review.createdAt).toLocaleDateString('es-EC', { dateStyle: 'medium' })}</span>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {review.kind === 'PRODUCT' ? <><Footprints className="size-3.5" aria-hidden="true" />Producto: {review.productName ?? '—'}</> : <><Store className="size-3.5" aria-hidden="true" />Taller: {review.workshopName}</>}
                        {review.kind === 'PRODUCT' && <span>· {review.workshopName}</span>}
                    </p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${hidden ? 'bg-muted text-muted-foreground' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'}`}>{hidden ? 'Oculta' : 'Publicada'}</span>
            </div>
            {review.title && <p className="font-semibold">{review.title}</p>}
            <p className="whitespace-pre-line">{review.body}</p>
            {hidden && review.hiddenReason && <p className="rounded-md bg-muted px-3 py-2 text-xs">Motivo de ocultarla: {review.hiddenReason}</p>}
            {review.response && mode !== 'respond' && <div className="rounded-md border border-border bg-muted/50 px-3 py-2">
                <p className="text-xs font-semibold">Respuesta de {review.workshopName}</p>
                <p className="mt-1 whitespace-pre-line">{review.response}</p>
            </div>}
            {mode === 'respond' && <div className="space-y-2">
                <label className="block text-xs font-medium">Respuesta pública ({text.length}/{REVIEW_LIMITS.responseMax})
                    <textarea className="mt-1 min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm" maxLength={REVIEW_LIMITS.responseMax} value={text} onChange={event => setText(event.target.value)} />
                </label>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" disabled={busy} onClick={() => void run(() => api.mutate(respondMutation, { id: review.id, response: text }))}>Publicar respuesta</Button>
                    {review.response && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(() => api.mutate(respondMutation, { id: review.id, response: '' }))}>Quitar respuesta</Button>}
                    <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setMode('idle'); setText(review.response ?? ''); }}>Cancelar</Button>
                </div>
            </div>}
            {mode === 'hide' && <div className="space-y-2">
                <label className="block text-xs font-medium">Motivo para ocultarla (lo ve el cliente)
                    <input className={`${field} mt-1 w-full`} maxLength={REVIEW_LIMITS.reasonMax} value={hideReason} placeholder="Ej.: lenguaje ofensivo o datos personales" onChange={event => setHideReason(event.target.value)} />
                </label>
                <div className="flex gap-2">
                    <Button type="button" size="sm" variant="destructive" disabled={busy || !hideReason.trim()} onClick={() => void run(() => api.mutate(statusMutation, { id: review.id, status: 'HIDDEN', reason: hideReason }))}>Ocultar reseña</Button>
                    <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => setMode('idle')}>Cancelar</Button>
                </div>
            </div>}
            {mode === 'idle' && <div className="flex flex-wrap gap-2">
                {canRespond && <Button type="button" size="sm" variant="outline" onClick={() => setMode('respond')}><MessageSquareText className="mr-1 size-4" aria-hidden="true" />{review.response ? 'Editar respuesta' : 'Responder'}</Button>}
                {hidden
                    ? <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(() => api.mutate(statusMutation, { id: review.id, status: 'PUBLISHED' }))}><Eye className="mr-1 size-4" aria-hidden="true" />Volver a publicar</Button>
                    : <Button type="button" size="sm" variant="outline" onClick={() => setMode('hide')}><EyeOff className="mr-1 size-4" aria-hidden="true" />Ocultar</Button>}
            </div>}
        </CardContent>
    </Card>;
}

function ReviewsPage() {
    const { channels } = useAuth();
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const superadmin = isSuperadmin(channels);
    const [filters, setFilters] = useState<Filters>({ kind: '', status: '' });
    const [page, setPage] = useState(0);
    const list = useQuery({
        queryKey: ['marketplace-reviews', activeChannel?.id, filters, page],
        queryFn: () => api.query(listQuery, { options: { kind: filters.kind || null, status: filters.status || null, skip: page * PAGE, take: PAGE } }) as Promise<{ marketplaceReviews: { totalItems: number; items: AdminReview[] } }>,
    });
    const items = list.data?.marketplaceReviews.items ?? [];
    const total = list.data?.marketplaceReviews.totalItems ?? 0;
    const pages = Math.max(1, Math.ceil(total / PAGE));
    const refresh = () => client.invalidateQueries({ queryKey: ['marketplace-reviews'] });
    const set = (patch: Partial<Filters>) => { setFilters(current => ({ ...current, ...patch })); setPage(0); };

    return <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
        <header className="flex items-start gap-3">
            <MessageSquareText className="mt-1 size-6 text-muted-foreground" aria-hidden="true" />
            <div>
                <h1 className="text-2xl font-semibold">Reseñas</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    {superadmin ? 'Opiniones de los compradores sobre los productos y talleres del marketplace. Puedes ocultar las que incumplan las normas.' : 'Opiniones de tus compradores sobre tus productos y tu taller. Respóndelas en público u oculta las que incumplan las normas.'}
                </p>
            </div>
        </header>
        <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm">Tipo<select className={`${field} mt-1`} style={selectStyle} value={filters.kind} onChange={event => set({ kind: event.target.value as Filters['kind'] })}>
                <option value="">Todas</option><option value="PRODUCT">Productos</option><option value="WORKSHOP">Taller</option>
            </select></label>
            <label className="text-sm">Estado<select className={`${field} mt-1`} style={selectStyle} value={filters.status} onChange={event => set({ status: event.target.value as Filters['status'] })}>
                <option value="">Todas</option><option value="PUBLISHED">Publicadas</option><option value="HIDDEN">Ocultas</option>
            </select></label>
            <p className="pb-2 text-sm text-muted-foreground">{total} {total === 1 ? 'reseña' : 'reseñas'}</p>
        </div>
        {list.isLoading ? <p>Cargando…</p> : list.error ? <p role="alert">{reason(list.error, 'No se pudieron cargar las reseñas.')}</p>
            : !items.length ? <p className="rounded-md border p-6 text-center text-sm text-muted-foreground">Aún no hay reseñas con estos filtros.</p>
                : <div className="space-y-3">{items.map(review => <ReviewCard key={review.id} review={review} canRespond={!superadmin} onChanged={refresh} />)}</div>}
        {pages > 1 && <div className="flex items-center gap-3">
            <Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Anterior</Button>
            <span className="text-sm text-muted-foreground">Página {page + 1} de {pages}</span>
            <Button type="button" variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => setPage(value => value + 1)}>Siguiente</Button>
        </div>}
    </div>;
}

export const reviewsRoute: DashboardRouteDefinition = {
    path: '/reviews',
    navMenuItem: { sectionId: 'multivendor', id: 'marketplace-reviews', title: 'Reseñas', icon: MessageSquareText, requiresPermission: 'UpdateSeller' },
    loader: () => ({ breadcrumb: 'Reseñas' }),
    component: ReviewsPage,
};
