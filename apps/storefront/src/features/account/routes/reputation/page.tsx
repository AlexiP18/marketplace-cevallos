import type {Metadata} from 'next';
import {getTranslations} from 'next-intl/server';
import {CheckCircle2, CircleSlash, Gavel, Hourglass, ShieldAlert, ShieldCheck} from 'lucide-react';
import {query} from '@/platform/vendure/api';
import {redirect} from '@/platform/i18n/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {formatDate} from '@/platform/i18n/format';
import {GetMyReputationQuery, reputationMessageKey, type MyReputation} from '@/features/account/reputation';
import {ClaimDialog} from './claim-dialog';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Account'});
    return {title: t('reputationPageTitle')};
}

/** Tres casillas, una por strike, con el texto al lado: la reputación no se transmite solo con color. */
function StrikeMeter({level, label}: {level: MyReputation; label: string}) {
    const tone = level.blocked ? 'bg-destructive' : level.active >= level.max - 1 ? 'bg-orange-500' : 'bg-amber-400';
    return <div className="flex flex-wrap items-center gap-3" data-strike-meter={level.active}>
        <span className="inline-flex gap-1.5" aria-hidden="true">
            {Array.from({length: level.max}, (_, index) => <span key={index} className={`h-3 w-12 rounded-sm ${index < level.active ? tone : 'bg-muted'}`}/>)}
        </span>
        <span className={`text-sm font-semibold tabular-nums ${level.blocked ? 'text-destructive' : ''}`}>{label}</span>
    </div>;
}

/** ECOMM-152: «Mi cuenta → Reputación». Muestra los strikes vigentes y el historial, con el taller y el motivo. */
export default async function ReputationPage(props: PageProps<'/[locale]/account/reputation'>) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Account'});
    const params = await props.searchParams;
    const {data} = await query(GetMyReputationQuery, {}, {useAuthToken: true});
    const level = data.myReputation;
    const claims = data.myReputationClaims ?? [];
    const categories = data.reputationClaimCategories ?? [];
    // ECOMM-173: desde el aviso del comprobante rechazado se llega con el pedido y el motivo ya elegidos.
    const claimOrder = typeof params.reclamo === 'string' ? params.reclamo.slice(0, 50) : '';
    const claimCategory = typeof params.motivo === 'string' && categories.some(item => item.code === params.motivo) ? params.motivo : '';
    if (!level) return redirect({href: '/sign-in?redirectTo=/account/reputation', locale});
    const key = reputationMessageKey(level);
    const Icon = level.blocked || level.active ? ShieldAlert : ShieldCheck;

    return <div className="space-y-6">
        <header className="space-y-2">
            <h1 className="text-3xl font-bold">{t('reputationPageTitle')}</h1>
            <p className="max-w-[65ch] text-muted-foreground">{t('reputationIntro', {max: level.max})}</p>
        </header>

        <section className={`space-y-4 rounded-xl border p-5 ${level.blocked ? 'border-destructive/60 bg-destructive/5' : 'bg-card'}`} aria-labelledby="reputation-level">
            <div className="flex items-start gap-3">
                <Icon className={`mt-0.5 size-6 shrink-0 ${level.blocked || level.active ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'}`} aria-hidden="true"/>
                <div className="space-y-3">
                    <h2 id="reputation-level" className="sr-only">{t('reputation')}</h2>
                    <StrikeMeter level={level} label={t('reputationMeter', {active: level.active, max: level.max})}/>
                    <p role={level.blocked ? 'alert' : undefined} className={level.blocked ? 'font-medium text-destructive' : ''}>
                        {t(key, {max: level.max, remaining: level.remaining})}
                    </p>
                </div>
            </div>
        </section>

        <section className="space-y-3" aria-labelledby="reputation-history">
            <h2 id="reputation-history" className="text-lg font-semibold">{t('reputationHistory')}</h2>
            {level.strikes.length === 0
                ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t('reputationEmpty')}</p>
                : <ul className="space-y-3">
                    {level.strikes.map(strike => {
                        const active = strike.status === 'ACTIVE';
                        const status = t(`reputationStatus${strike.status}`);
                        return <li key={strike.id} className={`space-y-2 rounded-xl border p-4 text-sm ${active ? 'border-destructive/40' : 'bg-muted/30'}`}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="flex items-center gap-2 font-semibold">
                                    {active ? <ShieldAlert className="size-4 text-destructive" aria-hidden="true"/> : strike.status === 'RESOLVED' ? <CheckCircle2 className="size-4 text-muted-foreground" aria-hidden="true"/> : <CircleSlash className="size-4 text-muted-foreground" aria-hidden="true"/>}
                                    {strike.categoryLabel}
                                </p>
                                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${active ? 'bg-destructive/10 text-destructive' : 'bg-muted text-muted-foreground'}`}>{status}</span>
                            </div>
                            <p className="whitespace-pre-line">{strike.reason}</p>
                            <p className="text-xs text-muted-foreground">
                                {formatDate(strike.createdAt, 'short', locale)} · {t('reputationFrom', {workshop: strike.workshopName})}
                                {strike.orderCode && <> · {t('reputationOrder', {code: strike.orderCode})}</>}
                            </p>
                            {!active && strike.closedReason && strike.closedAt && <p className="rounded-md bg-muted px-3 py-2 text-xs">
                                {t('reputationClosed', {status, date: formatDate(strike.closedAt, 'short', locale), reason: strike.closedReason})}
                            </p>}
                            {/* ECOMM-173: el cliente puede reclamar un strike que considera injusto. */}
                            {active && strike.orderCode && !claims.some(claim => claim.orderCode === strike.orderCode && claim.status === 'OPEN') &&
                                <ClaimDialog categories={categories} orderCode={strike.orderCode} category="STRIKE_INJUSTO" label={t('claimStrike')}/>}
                        </li>;
                    })}
                </ul>}
            {level.active > 0 && !level.blocked && <p className="text-sm text-muted-foreground">{t('reputationHelp')}</p>}
        </section>

        {/* ECOMM-173: reclamos a talleres; el GAD Cevallos los revisa y decide. */}
        <section className="space-y-3" aria-labelledby="reputation-claims" data-reputation-claims>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="reputation-claims" className="text-lg font-semibold">{t('claimsTitle')}</h2>
                <ClaimDialog categories={categories} orderCode={claimOrder} category={claimCategory} defaultOpen={Boolean(claimOrder)} variant="default"/>
            </div>
            <p className="max-w-[65ch] text-sm text-muted-foreground">{t('claimsIntro')}</p>
            {claims.length === 0
                ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t('claimsEmpty')}</p>
                : <ul className="space-y-3">
                    {claims.map(claim => <li key={claim.id} className="space-y-2 rounded-xl border p-4 text-sm" data-claim={claim.status}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="flex items-center gap-2 font-semibold">
                                {claim.status === 'OPEN' ? <Hourglass className="size-4 text-amber-600" aria-hidden="true"/> : <Gavel className="size-4 text-muted-foreground" aria-hidden="true"/>}
                                {claim.categoryLabel}
                            </p>
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${claim.status === 'OPEN' ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200' : 'bg-muted text-muted-foreground'}`}>
                                {claim.status === 'OPEN' ? t('claimStatusOpen') : t('claimStatusDecided')}
                            </span>
                        </div>
                        <p className="whitespace-pre-line">{claim.description}</p>
                        <p className="text-xs text-muted-foreground">
                            {formatDate(claim.createdAt, 'short', locale)} · {claim.workshopName} · {t('reputationOrder', {code: claim.orderCode})}
                            {claim.requestStrike && <> · {t('claimAskedStrike')}</>}
                        </p>
                        {claim.status === 'DECIDED' && claim.decidedAt && <p className="rounded-md bg-muted px-3 py-2 text-xs">
                            {t('claimDecided', {decision: claim.decision === 'SELLER_STRIKE' ? t('claimDecisionUpheld') : t('claimDecisionDismissed'), date: formatDate(claim.decidedAt, 'short', locale), note: claim.decisionNote ?? ''})}
                        </p>}
                    </li>)}
                </ul>}
        </section>
    </div>;
}
