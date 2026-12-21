import {NavigationLink} from '@/site/navigation/navigation-link';
import {NavbarCollections} from '@/site/navigation/navbar/navbar-collections';
import {NavbarCart} from '@/site/navigation/navbar/navbar-cart';
import {NavbarUser} from '@/site/navigation/navbar/navbar-user';
import {ThemeSwitcher} from '@/site/navigation/navbar/theme-switcher';
import {LanguagePicker} from '@/site/navigation/navbar/language-picker';
import {CurrencyPickerWrapper} from '@/site/navigation/navbar/currency-picker-wrapper';
import {MobileNavWrapper} from '@/site/navigation/navbar/mobile-nav-wrapper';
import {Suspense} from 'react';
import {SearchInput} from '@/features/search/search-input';
import {SavedProducts, SoundToggle} from '@/features/shopping/widgets';
import {NavbarUserSkeleton} from '@/site/navigation/skeletons/navbar-user-skeleton';
import {SearchInputSkeleton} from '@/site/navigation/skeletons/search-input-skeleton';
import {LayoutGrid, LifeBuoy, MapPin, Store, Package} from 'lucide-react';
import Image from 'next/image';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {HeaderNav, SignedInOnly} from '@/site/navigation/navbar/header-nav-links';
import {SessionSync} from '@/features/authentication/session-sync';
import {StrikeNotice} from '@/features/account/strike-notice';
import {BuyerNoticesBell} from '@/features/account/buyer-notices-bell';
import {MenuBar} from '@/site/navigation/navbar/menu-bar';

export async function Navbar() {
    const t = await getTranslations({locale: await getRouteLocale(), namespace: 'Navigation'});
    return <>
    <header className="marketplace-header sticky top-0 z-40">
        <div className="hidden border-b border-white/10 md:block">
            <div className="container mx-auto flex items-center justify-between px-4 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden="true"/>Cevallos · Tungurahua · Ecuador</span>
                <div className="flex items-center gap-5">
                    <NavigationLink href="/help" className="inline-flex items-center gap-1.5 hover:underline underline-offset-4 pointer-coarse:min-h-6"><LifeBuoy className="size-3.5" aria-hidden="true"/>{t('help')}</NavigationLink>
                    <NavigationLink href="/seller-registration" className="inline-flex items-center gap-1.5 hover:underline underline-offset-4 pointer-coarse:min-h-6"><Store className="size-3.5" aria-hidden="true"/>{t('sellWithUs')}</NavigationLink>
                </div>
            </div>
        </div>
        <div className="header-main container mx-auto grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-2.5 lg:grid-cols-[160px_minmax(0,1fr)_auto] lg:gap-6 lg:py-2">
            <div className="header-brand flex min-w-0 items-center gap-2">
                <Suspense><MobileNavWrapper/></Suspense>
                <NavigationLink href="/" className="brand-mark shrink-0 rounded-md bg-white px-1.5 py-1" aria-label="CalzArte">
                    <Image src="/brand/calzarte-box.svg" alt="CalzArte" width={942} height={1087} className="h-8 w-auto min-[400px]:hidden" unoptimized priority/>
                    <Image src="/brand/calzarte-horizontal.svg" alt="CalzArte — GAD Cevallos Hub" width={1318} height={471} className="hidden h-auto w-28 min-[400px]:block lg:w-[132px]" unoptimized priority/>
                </NavigationLink>
            </div>
            <div className="header-search col-span-2 row-start-2 min-w-0 lg:col-span-1 lg:row-start-auto"><Suspense fallback={<SearchInputSkeleton/>}><SearchInput className="w-full"/></Suspense></div>
            <div className="header-actions col-start-2 row-start-1 flex items-center gap-1 lg:col-start-3">
                <SavedProducts/>
                {/* ECOMM-213: avisos de los pedidos y de la cuenta, en pila. */}
                <BuyerNoticesBell/>
                <Suspense><NavbarCart/></Suspense>
                <Suspense fallback={<NavbarUserSkeleton/>}><NavbarUser/></Suspense>
                <Suspense><SessionSync/></Suspense>
                {/* Revisión del 2026-12-04: aviso de strike del taller, con opción de apelar. */}
                <StrikeNotice/>
            </div>
        </div>
        <MenuBar>
            <div className="container mx-auto flex min-w-0 items-center justify-between gap-2 px-4 py-1">
                <div className="flex min-w-0 items-center gap-1 text-sm">
                    <HeaderNav href="/search"><LayoutGrid className="size-4 shrink-0" aria-hidden="true"/>{t('catalog')}</HeaderNav>
                    <div className="hidden min-w-0 md:block"><Suspense><NavbarCollections/></Suspense></div>
                    <HeaderNav href="/workshops" className="hidden min-[380px]:inline-flex"><Store className="size-4 shrink-0" aria-hidden="true"/>{t('workshops')}</HeaderNav>
                    <Suspense><SignedInOnly><HeaderNav href="/account/orders" className="hidden xl:inline-flex"><Package className="size-4" aria-hidden="true"/>{t('orders')}</HeaderNav></SignedInOnly></Suspense>
                </div>
                <div className="header-preferences flex shrink-0 items-center">
                    <Suspense><LanguagePicker/></Suspense>
                    <div className="hidden sm:block"><Suspense><CurrencyPickerWrapper/></Suspense></div>
                    <Suspense><ThemeSwitcher/></Suspense>
                    <SoundToggle/>
                </div>
            </div>
        </MenuBar>
    </header>
    <div className="header-menubar-spacer" aria-hidden="true"/>
    </>;
}
