'use server';

import {parse} from 'graphql';
import {uniqueByOrderCode} from './shipment-rules.mjs';
import type {TadaDocumentNode} from 'gql.tada';
import {query} from '@/platform/vendure/api';
import {addToCart} from '@/features/products/add-to-cart';

/** ECOMM-143: avance del pedido por taller, tal como lo registra Bodega. */
export type OrderStage = 'PENDING_PAYMENT' | 'PAYMENT_REVIEW' | 'PAYMENT_APPROVED' | 'PICKING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
/** ECOMM-147: comprobante rechazado por el taller, con su contacto público y los pares para volver a comprar. */
export type ProofRejection = {
    reason: string;
    reviewedAt: string | null;
    workshopContact: {slug: string; whatsapp: string | null; email: string | null; phone: string | null} | null;
    rebuy: Array<{productVariantId: string; quantity: number}>;
};
/** `approvedAt` (ECOMM-189): cuándo aprobó el taller el comprobante; null con PayPal, sin pagar o cancelado. */
export type WorkshopProgress = {orderCode: string; workshop: string; stage: OrderStage; pairs: number; scanned: number; rejection?: ProofRejection | null; approvedAt?: string | null; logo?: {preview: string} | null};
export type OrderProgress = {stage: OrderStage; workshops: WorkshopProgress[]};

const progressQuery = parse(`query OrderProgress($code: String!) {
    orderByCode(code: $code) { state marketplaceProgress { stage workshops { orderCode workshop stage pairs scanned approvedAt
        rejection { reason reviewedAt workshopContact { slug whatsapp email phone } rebuy { productVariantId quantity } } logo { preview } } } }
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

export type RebuyResult = {added: number; total: number; error?: string; requiresLogin?: true};

/**
 * ECOMM-147: «Volver a comprar» los pares de un taller que rechazó el comprobante. Agrega cada variante al carrito con
 * las mismas reglas que la ficha del producto (sesión, stock y canal); el servidor de Vendure vuelve a validar todo.
 */
export async function rebuyLines(lines: Array<{productVariantId: string; quantity: number}>): Promise<RebuyResult> {
    const valid = (Array.isArray(lines) ? lines : []).slice(0, 50)
        .filter(line => /^\d{1,10}$/.test(String(line?.productVariantId)) && Number.isInteger(line?.quantity) && line.quantity > 0 && line.quantity <= 99);
    let added = 0;
    let error: string | undefined;
    for (const line of valid) {
        const result = await addToCart(String(line.productVariantId), line.quantity);
        if ('requiresLogin' in result && result.requiresLogin) return {added, total: valid.length, requiresLogin: true};
        if (result.success) added += 1;
        else error ??= result.error;
    }
    return {added, total: valid.length, ...(added < valid.length && error ? {error} : {})};
}

/** ECOMM-177: pedido de un taller para el aviso de despacho; `parentCode` es el pedido del comprador que lo agrupa. */
export type ShipmentEntry = {orderCode: string; workshop: string; stage: OrderStage; parentCode: string; approvedAt?: string | null};

const recentProgressQuery = parse(`query RecentOrderProgress {
    activeCustomer { orders(options: {take: 10, sort: {createdAt: DESC}, filter: {state: {notEq: "AddingItems"}, type: {notEq: "Seller"}}}) {
        items { code marketplaceProgress { workshops { orderCode workshop stage approvedAt } } } } }
}`) as unknown as TadaDocumentNode<{activeCustomer: {orders: {items: Array<{code: string; marketplaceProgress: {workshops: Array<{orderCode: string; workshop: string; stage: OrderStage; approvedAt: string | null}>}}>}} | null}, Record<string, never>>;

/**
 * ECOMM-177: avance de los talleres de los 10 pedidos más recientes del comprador, para avisar en «Mis pedidos» cuando
 * uno se despacha. Sin sesión o sin respuesta devuelve una lista vacía y el aviso no aparece.
 */
export async function readRecentShipments(): Promise<ShipmentEntry[]> {
    try {
        const customer = (await query(recentProgressQuery, {}, {useAuthToken: true, fetch: {cache: 'no-store'}})).data.activeCustomer;
        // ECOMM-241: sin pedidos de taller en la lista (ya vienen dentro del pedido del comprador); un pedido de taller repetido
        // abría el aviso de despacho o de pago con la misma tienda dos veces.
        const entries = (customer?.orders.items ?? []).flatMap(order => order.marketplaceProgress.workshops.map(item => ({...item, parentCode: order.code})));
        return uniqueByOrderCode(entries);
    } catch {
        return [];
    }
}
