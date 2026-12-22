import type {Metadata} from 'next';
import {Suspense} from 'react';
import {query} from '@/platform/vendure/api';
import {GetOrderDetailQuery, GetOrderExtrasQuery, GetOrderIndexQuery} from '@/features/account/graphql';
import {orderNumberOf} from '@/features/account/order-index.mjs';
import {getTranslations} from 'next-intl/server';
import {getRouteLocale} from '@/platform/i18n/server';
import {OrderDetail} from './order-detail';

type OrderDetailPageProps = PageProps<'/[locale]/account/orders/[code]'>;

export async function generateMetadata({params}: OrderDetailPageProps): Promise<Metadata> {
    const {code} = await params;
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Account'});
    return {
        title: t('order', {code}),
    };
}

export default async function OrderDetailPage(props: OrderDetailPageProps) {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Common'});

    // Start the fetch in the page (dynamic parent) and pass promise into Suspense.
    const orderPromise = props.params.then(({code}) =>
        query(GetOrderDetailQuery, {code}, {useAuthToken: true, fetch: {}})
    );
    // ECOMM-140: taller de cada línea y envío por taller; si falla, el detalle se muestra sin ellos.
    const extrasPromise = props.params.then(({code}) =>
        query(GetOrderExtrasQuery, {code}, {useAuthToken: true, fetch: {}}).then(result => result.data.orderByCode).catch(() => null)
    );
    const numberPromise = props.params.then(({code}) =>
        query(GetOrderIndexQuery, {}, {useAuthToken: true}).then(result => orderNumberOf(result.data.activeCustomerOrderIndex, code)).catch(() => null)
    );
    // ECOMM-131: el checkout llega aquí con `?pago=enviado` cuando ya no queda nada por pagar.
    const paymentSentPromise = props.searchParams.then(params => params.pago === 'enviado');

    return (
        <Suspense fallback={<div className="p-8 text-center">{t('loading')}</div>}>
            <OrderDetail orderPromise={orderPromise} extrasPromise={extrasPromise} paymentSentPromise={paymentSentPromise} numberPromise={numberPromise} />
        </Suspense>
    );
}
