'use server';

import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';

/** ECOMM-143: avance del pedido por taller, tal como lo registra Bodega. */
export type OrderStage = 'PENDING_PAYMENT' | 'PAYMENT_REVIEW' | 'PAYMENT_APPROVED' | 'PICKING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
export type OrderProgress = {stage: OrderStage; workshops: Array<{orderCode: string; workshop: string; stage: OrderStage; pairs: number; scanned: number}>};

const progressQuery = parse(`query OrderProgress($code: String!) {
    orderByCode(code: $code) { state marketplaceProgress { stage workshops { orderCode workshop stage pairs scanned } } }
}`) as unknown as TadaDocumentNode<{orderByCode: {state: string; marketplaceProgress: OrderProgress} | null}, {code: string}>;

/** Lo consulta el detalle del pedido cada pocos segundos; sin respuesta, devuelve null y se conserva lo mostrado. */
export async function readOrderProgress(code: string): Promise<{state: string; progress: OrderProgress} | null> {
    try {
        const order = (await query(progressQuery, {code}, {useAuthToken: true, fetch: {cache: 'no-store'}})).data.orderByCode;
        return order ? {state: order.state, progress: order.marketplaceProgress} : null;
    } catch {
        return null;
    }
}
