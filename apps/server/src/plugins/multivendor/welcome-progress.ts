/**
 * ECOMM-198: pasos de la guía de inicio del almacén y la regla de cuándo cada uno está hecho. Módulo puro: lo usan
 * `SellerProfileService` (la autoridad, con los datos del canal) y el dashboard para el contador «Guía de inicio · N de 8».
 */
export const WELCOME_STEP_KEYS = ['profile', 'storefront', 'wallets', 'shipping', 'catalog', 'product', 'stock', 'team'] as const;
export type WelcomeStepKey = (typeof WELCOME_STEP_KEYS)[number];

/** El equipo es opcional: no impide que la guía se dé por terminada. */
export const OPTIONAL_WELCOME_STEPS: readonly WelcomeStepKey[] = ['team'];

type ProfileData = {
    address?: string | null;
    contactPhone?: string | null;
    socialLinks?: { googleMaps?: string | null } | null;
    logo?: unknown;
    paymentModalities?: { transferenciaBancaria?: boolean } | null;
    primaryBankAccount?: { accountNumber?: string | null } | null;
    digitalWallets?: unknown[] | null;
};

export type WelcomeFacts = {
    profile: ProfileData;
    storefront: boolean;
    paypal: boolean;
    shipping: boolean;
    catalog: boolean;
    product: boolean;
    stock: boolean;
    team: boolean;
};

const filled = (value: unknown) => typeof value === 'string' && value.trim().length > 0;

export function welcomeStepsDone(facts: WelcomeFacts): Record<WelcomeStepKey, boolean> {
    const { profile } = facts;
    // Con transferencia, la cuenta principal debe tener número; sin ella basta con los datos de contacto.
    const bankReady = !profile.paymentModalities?.transferenciaBancaria || filled(profile.primaryBankAccount?.accountNumber);
    return {
        profile: filled(profile.address) && filled(profile.contactPhone) && filled(profile.socialLinks?.googleMaps) && bankReady,
        storefront: facts.storefront && !!profile.logo,
        wallets: (profile.digitalWallets?.length ?? 0) > 0 || facts.paypal,
        shipping: facts.shipping,
        catalog: facts.catalog,
        product: facts.product,
        stock: facts.stock,
        team: facts.team,
    };
}

export type WelcomeProgress = { done: number; total: number; complete: boolean };

/** Cuenta los pasos hechos; la guía está completa cuando lo están todos los obligatorios. */
export function welcomeProgress(steps: Array<{ key: string; done: boolean }>): WelcomeProgress {
    const required = steps.filter(step => !OPTIONAL_WELCOME_STEPS.includes(step.key as WelcomeStepKey));
    return { done: steps.filter(step => step.done).length, total: steps.length, complete: steps.length > 0 && required.every(step => step.done) };
}
