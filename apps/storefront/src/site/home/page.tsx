import RetailHome, {generateMetadata as retailMetadata} from './retail-page';
import WholesaleCatalog, {generateMetadata as wholesaleMetadata} from '@/features/catalog/page';
import {PurchaseModeSwitch} from '@/features/catalog/purchase-mode-switch';
import {Suspense} from 'react';
import {Handshake} from 'lucide-react';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {Link} from '@/platform/i18n/navigation';
import {wholesaleAccess, type WholesaleAccess} from '@/features/catalog/wholesale-access';

type Props = {searchParams: Promise<Record<string, string | string[] | undefined>>};
export async function generateMetadata({searchParams}: Props) {
    return (await searchParams).modo === 'b2b' && await wholesaleAccess() === 'allowed' ? wholesaleMetadata() : retailMetadata();
}
/** Aviso cuando se pide Mayorista B2B sin un RUC registrado (ECOMM-117): explica cómo habilitarlo. */
async function WholesaleUnavailable({access}: {access: Exclude<WholesaleAccess, 'allowed'>}) {
    const t = await getTranslations({locale: await getRouteLocale(), namespace: 'Catalog'});
    return <div className="container mx-auto px-4 pt-4"><aside className="wholesale-notice" aria-labelledby="wholesale-locked-title" role="status">
        <Handshake className="size-6 shrink-0" aria-hidden="true"/>
        <div className="min-w-0 space-y-1">
            <h2 id="wholesale-locked-title" className="font-display text-base font-bold">{t('wholesaleLockedTitle')}</h2>
            <p className="text-sm">{t('wholesaleLockedBody')}</p>
            <Link href={access === 'signed-out' ? '/sign-in?redirectTo=%2F%3Fmodo%3Db2b' : '/account/profile'} className="text-sm font-semibold underline underline-offset-4">
                {t(access === 'signed-out' ? 'wholesaleLockedSignIn' : 'wholesaleLockedRegister')}
            </Link>
        </div>
    </aside></div>;
}

async function Content(props: Props) {
    const wantsWholesale = (await props.searchParams).modo === 'b2b';
    // ECOMM-117: Mayorista B2B solo con un RUC registrado; para el resto, el selector de modo no aparece.
    const access = await wholesaleAccess();
    if (wantsWholesale && access === 'allowed') return <WholesaleCatalog {...props}/>;
    return <>
        {access === 'allowed' && <div className="container mx-auto px-4 py-4"><Suspense><PurchaseModeSwitch/></Suspense></div>}
        {wantsWholesale && access !== 'allowed' && <WholesaleUnavailable access={access}/>}
        <RetailHome/>
    </>;
}

export default function Home(props: Props) {
    return <Suspense fallback={
        <div className="container mx-auto space-y-6 px-4 py-8" aria-busy="true">
            <div className="h-16 animate-pulse rounded bg-muted motion-reduce:animate-none"/>
            <div className="h-80 animate-pulse rounded bg-muted motion-reduce:animate-none"/>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4" aria-hidden="true">
                {[0, 1, 2, 3].map(key => <div key={key} className="h-24 animate-pulse rounded bg-muted motion-reduce:animate-none"/>)}
            </div>
        </div>
    }><Content {...props}/></Suspense>;
}
