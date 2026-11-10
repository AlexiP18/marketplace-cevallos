import RetailHome, {generateMetadata as retailMetadata} from './retail-page';
import WholesaleCatalog, {generateMetadata as wholesaleMetadata} from '@/features/catalog/page';
import {PurchaseModeSwitch} from '@/features/catalog/purchase-mode-switch';
import {Suspense} from 'react';

type Props = {searchParams: Promise<Record<string, string | string[] | undefined>>};
export async function generateMetadata({searchParams}: Props) {
    return (await searchParams).modo === 'b2b' ? wholesaleMetadata() : retailMetadata();
}
async function Content(props: Props) {
    if ((await props.searchParams).modo === 'b2b') return <WholesaleCatalog {...props}/>;
    return <>
        <div className="container mx-auto px-4 py-4"><Suspense><PurchaseModeSwitch/></Suspense></div>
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
