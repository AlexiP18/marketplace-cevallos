import type {Metadata} from 'next';
import {getActiveCustomer} from '@/features/account/customer';
import {getCustomerContact} from '@/features/account/identity';
import {PurchaseInProgressQuery} from '@/features/account/graphql';
import {query} from '@/platform/vendure/api';
import {Link} from '@/platform/i18n/navigation';
import {LockKeyhole} from 'lucide-react';
import { ChangePasswordForm } from './change-password-form';
import { EditProfileForm } from './edit-profile-form';
import { EditEmailForm } from './edit-email-form';
import {getCustomerAvatar} from '@/features/account/avatar/actions';
import {ProfilePhoto} from '@/features/account/avatar/profile-photo';
import {getRouteLocale} from '@/platform/i18n/server';
import {getTranslations} from 'next-intl/server';

export async function generateMetadata(): Promise<Metadata> {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Account'});
    return {
        title: t('profilePageTitle'),
    };
}

export default async function ProfilePage() {
    const [customer, contact, purchase, avatar] = await Promise.all([
        getActiveCustomer(),
        getCustomerContact(),
        query(PurchaseInProgressQuery, {}, {useAuthToken: true}).then(result => result.data.activeCustomerPurchaseInProgress).catch(() => null),
        getCustomerAvatar(),
    ]);
    const locked = Boolean(purchase);
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Account'});

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold">{t('profile')}</h1>
                <p className="text-muted-foreground mt-2">
                    {t('manageAccountInfo')}
                </p>
            </div>

            {/* ECOMM-170: el servidor rechaza el cambio igual; aquí se explica y se desactivan los formularios. */}
            {purchase && <div role="status" data-purchase-in-progress className="flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-100">
                <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden="true"/>
                <p>
                    {t('profileLockedPurchase')}{' '}
                    <Link href={`/account/orders/${purchase}`} className="font-medium underline underline-offset-4">{t('profileLockedOrder', {code: purchase})}</Link>
                </p>
            </div>}

            {/* ECOMM-228: la foto no es un dato personal bloqueado por una compra en proceso. */}
            <ProfilePhoto image={avatar} name={`${customer?.firstName ?? ''} ${customer?.lastName ?? ''}`.trim()}/>

            <EditProfileForm customer={customer} contact={contact} locked={locked} />

            <EditEmailForm currentEmail={customer?.emailAddress || ''} locked={locked} />

            <ChangePasswordForm />
        </div>
    );
}
