import {getRouteLocale} from '@/platform/i18n/server';
import {Package, User, UserRound} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {buttonVariants} from '@/components/ui/button-variants';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Link } from '@/platform/i18n/navigation';
import {LoginButton} from "@/site/navigation/navbar/login-button";
import {getActiveCustomer} from '@/features/account/customer';
import {getTranslations} from 'next-intl/server';


export async function NavbarUser() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Navigation'});
    const customer = await getActiveCustomer().catch(() => null)

    if (!customer) {
        return (
            <>
                <Link href="/sign-in" aria-label={t('signIn')} className={buttonVariants({variant: 'ghost', size: 'icon', className: 'sm:hidden'})}>
                    <User className="size-5" aria-hidden="true"/>
                </Link>
                <div className="hidden sm:block"><Button render={<LoginButton isLoggedIn={false} />} variant="ghost" /></div>
            </>
        );
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger aria-label={t('profile')} render={<Button variant="ghost" />}>
                <User className="h-5 w-5"/>
                <span className="hidden max-w-32 truncate lg:inline">{t('greeting', {name: customer.firstName})}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
                {/* ECOMM-166: cada opción con su icono. */}
                <DropdownMenuItem render={<Link href="/account/profile" />}><UserRound aria-hidden="true"/>{t('profile')}</DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/account/orders" />}><Package aria-hidden="true"/>{t('orders')}</DropdownMenuItem>
                <DropdownMenuSeparator/>
                <DropdownMenuItem render={<LoginButton isLoggedIn={true} />} nativeButton />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
