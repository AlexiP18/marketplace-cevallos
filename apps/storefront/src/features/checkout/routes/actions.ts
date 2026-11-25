'use server';

import {mutate, query} from '@/platform/vendure/api';
import {parse} from 'graphql';
import type {TadaDocumentNode} from 'gql.tada';
import {SetOrderShippingAddressMutation, SetOrderBillingAddressMutation, SetOrderShippingMethodMutation, AddPaymentToOrderMutation, SetCustomerForOrderMutation} from '@/features/checkout/graphql';
import {CreateCustomerAddressMutation} from '@/features/account/graphql';
import {revalidatePath, updateTag} from 'next/cache';
import {redirect} from '@/platform/i18n/navigation';
import {getLocale} from 'next-intl/server';

interface AddressInput {
    fullName: string;
    streetLine1: string;
    streetLine2?: string;
    city: string;
    province: string;
    postalCode: string;
    countryCode: string;
    phoneNumber: string;
    company?: string;
}

export async function setShippingAddress(
    shippingAddress: AddressInput,
    useSameForBilling: boolean
) {
    const shippingResult = await mutate(
        SetOrderShippingAddressMutation,
        {input: shippingAddress},
        {useAuthToken: true}
    );

    if (shippingResult.data.setOrderShippingAddress.__typename !== 'Order') {
        throw new Error('Failed to set shipping address');
    }

    if (useSameForBilling) {
        await mutate(
            SetOrderBillingAddressMutation,
            {input: shippingAddress},
            {useAuthToken: true}
        );
    }

    const locale = await getLocale();
    revalidatePath(`/${locale}/checkout`);
}

export async function setShippingMethod(shippingMethodId: string) {
    const result = await mutate(
        SetOrderShippingMethodMutation,
        {shippingMethodId: [shippingMethodId]},
        {useAuthToken: true}
    );

    if (result.data.setOrderShippingMethod.__typename !== 'Order') {
        throw new Error('Failed to set shipping method');
    }

    const locale = await getLocale();
    revalidatePath(`/${locale}/checkout`);
}

export async function createCustomerAddress(address: AddressInput) {
    const result = await mutate(
        CreateCustomerAddressMutation,
        {input: address},
        {useAuthToken: true}
    );

    if (!result.data.createCustomerAddress) {
        throw new Error('Failed to create customer address');
    }

    const locale = await getLocale();
    revalidatePath(`/${locale}/checkout`);
    return result.data.createCustomerAddress;
}

export async function reserveCheckoutStock() {
    const document = parse('mutation { reserveMarketplaceCheckout { id state result errorCode message } }') as unknown as TadaDocumentNode<{reserveMarketplaceCheckout:{id:string;state:string;result?:{stockConfirmed?:boolean};message?:string}},Record<string,never>>;
    const job=(await mutate(document,{}, {useAuthToken:true})).data.reserveMarketplaceCheckout;
    return {id:job.id,stockConfirmed:job.result?.stockConfirmed===true,error:job.state==='failed' ? job.message||'No se pudo reservar el stock.' : undefined};
}

/**
 * ECOMM-123: el paso «Pago» se retoma sin el trabajo de la reserva (otra pestaña o sesión del navegador). El pedido ya
 * está reservado y en espera de pago: las instrucciones y los pagos salen del pedido activo, que el servidor valida.
 */
const ACTIVE_ORDER_JOB = 'active-order';
/**
 * Revisión de la MR: un trabajo guardado en el navegador deja de valer al cambiar la sesión (nuevo inicio de sesión), y
 * el servidor lo rechaza aunque el pedido siga reservado. Si el pedido activo tiene una reserva vigente, se sigue con él.
 */
async function hasLiveReservation() {
    const document = parse('query LiveReservation { activeOrder { marketplaceReservations { status expiresAt } } }') as unknown as TadaDocumentNode<{activeOrder: {marketplaceReservations: {status: string; expiresAt: string}[]} | null}, Record<string, never>>;
    try {
        const result = await query(document, {}, {useAuthToken: true, fetch: {cache: 'no-store'}});
        return (result.data.activeOrder?.marketplaceReservations ?? []).some(row => row.status === 'PENDING' && Date.parse(row.expiresAt) > Date.now());
    } catch {
        return false;
    }
}

async function waitForReservedOrder(id: string) {
    if (id === ACTIVE_ORDER_JOB) return undefined;
    // El servidor lanza un error (no lo devuelve) cuando el trabajo es de otra sesión: se trata igual que uno devuelto.
    let error: string | undefined;
    try { error = await waitForCheckoutPreparation(id); } catch (cause) { error = cause instanceof Error ? cause.message : 'No se pudo preparar el pedido.'; }
    return error && await hasLiveReservation() ? undefined : error;
}

async function waitForCheckoutPreparation(id:string) {
    const status = parse('query Reservation($id: String!) { marketplaceCheckoutJob(id: $id, wait: true) { state errorCode message } }') as unknown as TadaDocumentNode<{ marketplaceCheckoutJob: { state: string; errorCode?: string; message?: string } }, { id: string }>;
    let completed = false;
    for (let attempt = 0; attempt < 90; attempt++) {
        const response = await query(status, {id}, {useAuthToken: true});
        const result = response.data.marketplaceCheckoutJob;
        if (result.state === 'failed') return result.message || 'No se pudo preparar el pedido.';
        if (result.state === 'completed') { completed = true; break; }
    }
    if (!completed) return 'El pedido sigue preparándose. Vuelve a intentarlo en unos momentos.';

    const locale = await getLocale();
    revalidatePath(`/${locale}/checkout`);
}

export async function transitionToArrangingPayment() {
    const job=await reserveCheckoutStock();
    if(job.error) throw new Error(job.error);
    const error=await waitForCheckoutPreparation(job.id);
    if(error) throw new Error(error);
}

export async function placeOrder(paymentMethodCode: string, customMetadata: Record<string, unknown> = {}, reservationJobId?:string) {
    // First, transition the order to ArrangingPayment state
    if(reservationJobId) {
        const preparationError=await waitForCheckoutPreparation(reservationJobId);
        if(preparationError) return {error:preparationError};
        const check=parse('query($id:String!){activeOrder{id} marketplaceCheckoutJob(id:$id){result}}') as unknown as TadaDocumentNode<{activeOrder:{id:string}|null;marketplaceCheckoutJob:{result?:{orderId?:string|number}}},{id:string}>;
        const current=(await query(check,{id:reservationJobId},{useAuthToken:true})).data;
        if(!current.activeOrder || String(current.activeOrder.id)!==String(current.marketplaceCheckoutJob.result?.orderId)) return {error:'El carrito activo cambió. Revisa el pedido antes de pagar.'};
    } else await transitionToArrangingPayment();

    // Prepare metadata based on payment method
    const metadata: Record<string, unknown> = { ...customMetadata };

    // For standard payment, include the required fields
    if (paymentMethodCode === 'standard-payment') {
        metadata.shouldDecline = false;
        metadata.shouldError = false;
        metadata.shouldErrorOnSettle = false;
    }

    // PayPal exige el pedido aprobado en PayPal (paypalOrderId); el servidor lo captura y verifica.
    // La simulación solo la acepta el backend en desarrollo y debe pedirse de forma explícita.

    // Add payment to the order
    const result = await mutate(
        AddPaymentToOrderMutation,
        {
            input: {
                method: paymentMethodCode,
                metadata,
            },
        },
        {useAuthToken: true}
    );

    if (result.data.addPaymentToOrder.__typename !== 'Order') {
        const errorResult = result.data.addPaymentToOrder;
        return {error:errorResult.message};
    }

    const orderCode = result.data.addPaymentToOrder.code;

    // Update the cart tag to immediately invalidate cached cart data
    updateTag('cart');
    updateTag('active-order');

    const locale = await getLocale();
    redirect({href: `/order-confirmation/${orderCode}`, locale});
}

interface GuestCustomerInput {
    emailAddress: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
}

export type SetCustomerForOrderResult =
    | { success: true }
    | { success: false; errorCode: 'EMAIL_CONFLICT'; message: string }
    | { success: false; errorCode: 'GUEST_CHECKOUT_DISABLED'; message: string }
    | { success: false; errorCode: 'NO_ACTIVE_ORDER'; message: string }
    | { success: false; errorCode: 'UNKNOWN'; message: string };

export async function setCustomerForOrder(
    input: GuestCustomerInput
): Promise<SetCustomerForOrderResult> {
    const result = await mutate(
        SetCustomerForOrderMutation,
        { input },
        { useAuthToken: true }
    );

    const response = result.data.setCustomerForOrder;

    switch (response.__typename) {
        case 'Order': {
            const locale = await getLocale();
            revalidatePath(`/${locale}/checkout`);
            return { success: true };
        }
        case 'AlreadyLoggedInError':
            return { success: true };
        case 'EmailAddressConflictError':
            return { success: false, errorCode: 'EMAIL_CONFLICT', message: response.message };
        case 'GuestCheckoutError':
            return { success: false, errorCode: 'GUEST_CHECKOUT_DISABLED', message: response.message };
        case 'NoActiveOrderError':
            return { success: false, errorCode: 'NO_ACTIVE_ORDER', message: response.message };
        default:
            return { success: false, errorCode: 'UNKNOWN', message: 'Unknown error' };
    }
}

export interface PaymentInstruction {
    channelCode: string;
    workshop: string;
    amount: number;
    currencyCode: string;
    acceptsManualPayment: boolean;
    bankAccount: {bankName: string; accountType: string; accountNumber: string; accountHolderName: string | null; accountHolderId: string | null} | null;
    /** QR, enlace de pago o ambos (ECOMM-84). */
    wallets: {wallet: string; name: string; qr: {preview: string} | null; paymentUrl: string | null}[];
    proofStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | null;
    paid: boolean;
    paypal: {clientId: string; environment: string} | null;
    /** WhatsApp del taller (5939…) para coordinar el pago (ECOMM-123). */
    whatsapp?: string | null;
}

export interface PaymentInstructionsResult {
    instructions?: PaymentInstruction[];
    /** Código del pedido, para la referencia de la transferencia (ECOMM-92). */
    orderCode?: string | null;
    /** Vencimiento de la reserva (ISO), hasta cuando se debe adjuntar el comprobante. */
    expiresAt?: string | null;
    /** Instituciones financieras activas, como sugerencias del comprobante. */
    institutions?: string[];
    error?: string;
}

/** QR, cuenta, importe y estado del comprobante de cada taller del pedido reservado, con su código y su plazo. */
export async function getPaymentInstructions(jobId: string): Promise<PaymentInstructionsResult> {
    const error = await waitForReservedOrder(jobId);
    if (error) return {error};
    const document = parse('query PaymentInstructions{activeOrderPaymentInstructions{channelCode workshop amount currencyCode acceptsManualPayment bankAccount{bankName accountType accountNumber accountHolderName accountHolderId} wallets{wallet name qr{preview} paymentUrl} proofStatus paid paypal{clientId environment} whatsapp} activeOrder{code marketplaceReservations{expiresAt status}} financialInstitutionNames}') as unknown as TadaDocumentNode<{activeOrderPaymentInstructions: PaymentInstruction[]; activeOrder: {code: string; marketplaceReservations: {expiresAt: string; status: string}[]} | null; financialInstitutionNames: string[]}, Record<string, never>>;
    const result = await query(document, {}, {useAuthToken: true, fetch: {cache: 'no-store'}});
    // El plazo sale del resultado de la reserva; si el trabajo ya no está, el panel no muestra la fecha.
    const jobDocument = parse('query ReservationDeadline($id:String!){marketplaceCheckoutJob(id:$id){result}}') as unknown as TadaDocumentNode<{marketplaceCheckoutJob: {result: {expiresAt?: unknown} | null}}, {id: string}>;
    let expiresAt: string | null = null;
    if (jobId !== ACTIVE_ORDER_JOB) try {
        const job = await query(jobDocument, {id: jobId}, {useAuthToken: true, fetch: {cache: 'no-store'}});
        const value = job.data.marketplaceCheckoutJob.result?.expiresAt;
        expiresAt = typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : null;
    } catch {
        expiresAt = null;
    }
    // El plazo vigente es el de la reserva pendiente que vence antes: el taller puede extenderlo (ECOMM-127) y el
    // resultado del trabajo conserva el original. Sin reservas, queda el del trabajo.
    const pendingDeadline = (result.data.activeOrder?.marketplaceReservations ?? [])
        .filter(row => row.status === 'PENDING' && !Number.isNaN(Date.parse(row.expiresAt)))
        .map(row => new Date(row.expiresAt).toISOString()).sort()[0];
    expiresAt = pendingDeadline ?? expiresAt;
    return {
        instructions: result.data.activeOrderPaymentInstructions,
        orderCode: result.data.activeOrder?.code ?? null,
        expiresAt,
        institutions: result.data.financialInstitutionNames,
    };
}

/** Comprobante de la parte de un taller: el importe es el de ese taller, no el total del carrito. */
export async function submitBankProof(jobId: string, input: {channelCode: string; reference: string; institution: string; amount: number; file: string}) {
    const error = await waitForReservedOrder(jobId);
    if (error) throw new Error(error);
    const document = parse('mutation Proof($channelCode:String!,$reference:String!,$institution:String!,$amount:Int!,$file:String!){submitActiveOrderPaymentProof(channelCode:$channelCode,reference:$reference,institution:$institution,amount:$amount,file:$file)}') as unknown as TadaDocumentNode<{submitActiveOrderPaymentProof: boolean}, typeof input>;
    const result = await mutate(document, input, {useAuthToken: true});
    updateTag('cart'); updateTag('active-order');
    return result.data.submitActiveOrderPaymentProof;
}

/** Crea en el servidor el pedido de PayPal por la parte de un taller, con la cuenta PayPal de ese taller. */
export async function createSellerPayPalOrder(jobId: string, channelCode: string) {
    const error = await waitForReservedOrder(jobId);
    if (error) throw new Error(error);
    const document = parse('mutation($channelCode:String!){createSellerPayPalOrder(channelCode:$channelCode)}') as unknown as TadaDocumentNode<{createSellerPayPalOrder: string}, {channelCode: string}>;
    return (await mutate(document, {channelCode}, {useAuthToken: true})).data.createSellerPayPalOrder;
}

/** Captura el pago aprobado en PayPal; el servidor lo verifica y lo registra en el pedido del taller. */
export async function captureSellerPayPalOrder(channelCode: string, paypalOrderId: string) {
    const document = parse('mutation($channelCode:String!,$paypalOrderId:String!){captureSellerPayPalOrder(channelCode:$channelCode,paypalOrderId:$paypalOrderId)}') as unknown as TadaDocumentNode<{captureSellerPayPalOrder: boolean}, {channelCode: string; paypalOrderId: string}>;
    const result = await mutate(document, {channelCode, paypalOrderId}, {useAuthToken: true});
    updateTag('cart'); updateTag('active-order');
    return result.data.captureSellerPayPalOrder;
}
