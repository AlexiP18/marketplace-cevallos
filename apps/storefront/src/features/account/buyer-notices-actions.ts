'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {buyerNotices, type BuyerNotice, type NoticeOrder} from './buyer-notices.mjs';
import {strikeNoticeAction} from './strike-notice-actions';

const RecentOrdersQuery = parse(`query BuyerNotices {
    activeCustomer { orders(options: {take: 10, sort: {updatedAt: DESC}, filter: {state: {notEq: "AddingItems"}}}) {
        items { code updatedAt marketplaceProgress { stage workshops { orderCode workshop stage approvedAt rejection { reason reviewedAt } } } } } }
}`) as unknown as TadaDocumentNode<{activeCustomer: {orders: {items: NoticeOrder[]}} | null}, Record<string, never>>;

/** Avisos del cliente con sesión (ECOMM-213). Sin sesión, la API no devuelve pedidos y la lista queda vacía. */
export async function buyerNoticesAction(): Promise<BuyerNotice[]> {
    const [orders, strikes] = await Promise.all([
        query(RecentOrdersQuery, {}, {useAuthToken: true, fetch: {cache: 'no-store'}}),
        strikeNoticeAction().catch(() => null),
    ]);
    return buyerNotices(orders.data.activeCustomer?.orders.items ?? [], strikes?.strikes ?? [], Date.now());
}
