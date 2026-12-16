import {ArrowRight} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {Link} from '@/platform/i18n/navigation';
import {getRouteLocale} from '@/platform/i18n/server';
import {StepStack, type Step} from '@/components/ui/step-stack';

/** Los pasos del registro de taller, en el orden del formulario real (`seller-registration-form.tsx`). */
export const JOIN_STEPS = ['place', 'business', 'tax', 'admin', 'payments', 'review'] as const;

/** Cara de una tarjeta: numeral grande, título, línea y una barra con un segmento por paso, hasta este. */
function StepFace({n, total, title, line}: {n: number; total: number; title: string; line: string}) {
    return <div className="h-full w-full bg-[var(--step-bg,#fff)] text-[var(--step-ink,#0a0a0b)] [container-type:size]">
        <div className="flex h-full flex-col px-[8cqw] pb-[8cqw] pt-[11cqw]">
            <span className="text-[30cqw] font-light leading-[0.78] tracking-[-0.07em] text-[var(--step-accent,#a04018)]">{String(n).padStart(2, '0')}</span>
            <span className="mt-auto text-[9cqw] font-medium leading-[1.02] tracking-[-0.035em]">{title}</span>
            <span className="mt-[2.5cqw] text-[4.8cqw] leading-[1.35] text-[var(--step-mute,#4b5563)]">{line}</span>
            <span className="mt-[7cqw] flex gap-[1.6cqw]">
                {Array.from({length: total}, (_, j) => <span key={j} className="h-[1.1cqw] flex-1 rounded-full"
                    style={{background: j < n ? 'var(--step-accent, #a04018)' : 'var(--step-track, rgba(10,10,11,0.12))'}}/>)}
            </span>
        </div>
    </div>;
}

/**
 * «Trabaja con nosotros» (ECOMM-232): el proceso de registro de un taller contado con «Step Stack». Los pasos suben al
 * desplazar la página; con movimiento reducido se muestran como una lista de tarjetas. Termina con el botón para
 * registrarse, que reemplaza a la invitación anterior del inicio.
 */
export async function JoinUs() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Home'});
    const total = JOIN_STEPS.length;
    const items = JOIN_STEPS.map((key, i) => ({n: i + 1, title: t(`joinUs.steps.${key}.title`), line: t(`joinUs.steps.${key}.line`)}));
    const steps: Step[] = items.map(item => ({
        label: t('joinUs.stepLabel', {n: item.n, total, title: item.title, line: item.line}),
        content: <StepFace total={total} {...item}/>,
    }));
    const heading = <div className="max-w-xl">
        <p className="photo-wheel-eyebrow">{t('joinUs.eyebrow')}</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl">{t('joinUs.title')}</h2>
        <p className="mt-3 text-sm leading-relaxed text-white/75">{t('joinUs.intro')}</p>
    </div>;

    return <div className="join-us">
        <StepStack
            steps={steps}
            marquee={t('joinUs.marquee')}
            length={4}
            marqueeClassName="text-[clamp(4rem,12vw,12rem)] font-light leading-none tracking-[-0.045em] text-white/90"
            still={<div className="join-us-night px-4 py-14">
                <div className="container mx-auto">
                    {heading}
                    <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {items.map(item => <li key={item.n} className="aspect-[1/1.12] overflow-hidden rounded-3xl">
                            <StepFace total={total} {...item}/>
                        </li>)}
                    </ol>
                </div>
            </div>}
        >
            <div className="join-us-night absolute inset-0"/>
            <div className="absolute inset-x-[-20%] bottom-0 h-[70svh] bg-[radial-gradient(50%_60%_at_50%_100%,rgba(200,100,40,0.42),rgba(200,100,40,0.1)_50%,transparent_80%)]"/>
            {/* En pantallas anchas el título ocupa la mitad izquierda, fuera del mazo, que va centrado. */}
            <div className="container relative mx-auto px-4 pt-28 md:pt-36 md:[&>div]:max-w-[calc(50%-11rem)]">{heading}</div>
        </StepStack>
        <div className="container mx-auto flex flex-col items-start gap-5 px-4 py-12 sm:flex-row sm:items-center sm:justify-between md:py-16">
            <div>
                <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">{t('sellTitle')}</h2>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{t('sellDescription')}</p>
            </div>
            <Link href="/seller-registration" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                {t('sellAction')}<ArrowRight className="size-4" aria-hidden="true"/>
            </Link>
        </div>
    </div>;
}
