/**
 * ECOMM-118: reglas puras de envío. Zonas por distancia dentro del Ecuador, costo por zona y peso, y reparto de un
 * envío comunitario entre talleres. Sin dependencias de Vendure: se prueban por separado.
 */
import { formatEcuadorLandline, formatEcuadorMobile } from '../shared/ecuador-mobile';

export const SHIPPING_ZONES = ['LOCAL', 'PROVINCIAL', 'REGIONAL', 'NACIONAL', 'GALAPAGOS'] as const;
export type ShippingZone = typeof SHIPPING_ZONES[number];

export const ZONE_LABELS: Record<ShippingZone, string> = {
    LOCAL: 'Local (mismo cantón)',
    PROVINCIAL: 'Provincial (misma provincia)',
    REGIONAL: 'Regional (provincias vecinas)',
    NACIONAL: 'Nacional (resto del Ecuador continental)',
    GALAPAGOS: 'Galápagos',
};

/** Tarifa de un transportista en una zona. Importes en centavos. */
export type CarrierRate = {
    zone: ShippingZone;
    /** Peso incluido en el precio base (kg). */
    includedKg: number;
    basePrice: number;
    /** Precio de cada kg adicional, o fracción. */
    extraKgPrice: number;
    /** Tiempo de entrega, por ejemplo «1 a 2 días hábiles». */
    days: string;
};

/** Las 24 provincias del Ecuador y sus vecinas (para la zona regional). */
const NEIGHBORS: Record<string, string[]> = {
    azuay: ['canar', 'morona santiago', 'zamora chinchipe', 'loja', 'el oro', 'guayas'],
    bolivar: ['cotopaxi', 'tungurahua', 'chimborazo', 'guayas', 'los rios'],
    canar: ['azuay', 'chimborazo', 'morona santiago', 'guayas'],
    carchi: ['esmeraldas', 'imbabura', 'sucumbios'],
    chimborazo: ['bolivar', 'tungurahua', 'morona santiago', 'canar', 'guayas', 'cotopaxi'],
    cotopaxi: ['pichincha', 'napo', 'tungurahua', 'bolivar', 'los rios', 'santo domingo de los tsachilas', 'chimborazo'],
    'el oro': ['guayas', 'azuay', 'loja'],
    esmeraldas: ['carchi', 'imbabura', 'pichincha', 'santo domingo de los tsachilas', 'manabi'],
    galapagos: [],
    guayas: ['santa elena', 'manabi', 'los rios', 'bolivar', 'chimborazo', 'canar', 'azuay', 'el oro'],
    imbabura: ['carchi', 'esmeraldas', 'pichincha', 'sucumbios'],
    loja: ['el oro', 'azuay', 'zamora chinchipe'],
    'los rios': ['santo domingo de los tsachilas', 'cotopaxi', 'bolivar', 'guayas', 'manabi'],
    manabi: ['esmeraldas', 'santo domingo de los tsachilas', 'los rios', 'guayas', 'santa elena'],
    'morona santiago': ['pastaza', 'tungurahua', 'chimborazo', 'canar', 'azuay', 'zamora chinchipe'],
    napo: ['pichincha', 'sucumbios', 'orellana', 'pastaza', 'tungurahua', 'cotopaxi'],
    orellana: ['sucumbios', 'napo', 'pastaza'],
    pastaza: ['napo', 'orellana', 'morona santiago', 'tungurahua'],
    pichincha: ['imbabura', 'esmeraldas', 'santo domingo de los tsachilas', 'cotopaxi', 'napo', 'sucumbios'],
    'santa elena': ['manabi', 'guayas'],
    'santo domingo de los tsachilas': ['pichincha', 'esmeraldas', 'manabi', 'los rios', 'cotopaxi'],
    sucumbios: ['carchi', 'imbabura', 'pichincha', 'napo', 'orellana'],
    tungurahua: ['cotopaxi', 'napo', 'pastaza', 'morona santiago', 'chimborazo', 'bolivar'],
    'zamora chinchipe': ['loja', 'azuay', 'morona santiago'],
};
export const ECUADOR_PROVINCES = Object.keys(NEIGHBORS);

/** Sin tildes, minúsculas, sin «provincia de», con los nombres cortos habituales. */
export function normalizePlace(value: string | null | undefined) {
    const plain = (value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
        .replace(/^provincia (de |del )?/, '');
    const aliases: Record<string, string> = { 'santo domingo': 'santo domingo de los tsachilas', tsachilas: 'santo domingo de los tsachilas', morona: 'morona santiago', zamora: 'zamora chinchipe', 'islas galapagos': 'galapagos' };
    return aliases[plain] ?? plain;
}

/**
 * Zona de un envío desde el origen del almacén hasta la dirección de entrega. Una provincia que no se reconoce se
 * trata como nacional, para no cobrar de menos.
 */
export function shippingZone(origin: { province: string; canton: string }, destination: { province?: string | null; city?: string | null }): ShippingZone {
    const from = normalizePlace(origin.province);
    const to = normalizePlace(destination.province);
    if (to === 'galapagos') return 'GALAPAGOS';
    if (to && to === from) return normalizePlace(destination.city) === normalizePlace(origin.canton) ? 'LOCAL' : 'PROVINCIAL';
    if (to && (NEIGHBORS[from]?.includes(to) || NEIGHBORS[to]?.includes(from))) return 'REGIONAL';
    return 'NACIONAL';
}

/** Costo en centavos de un envío de `weightKg` con la tarifa de la zona; `null` si el transportista no llega ahí. */
export function shippingCost(rates: readonly CarrierRate[], zone: ShippingZone, weightKg: number): number | null {
    const rate = rates.find(item => item.zone === zone);
    if (!rate) return null;
    const extraKg = Math.max(0, Math.ceil(Math.max(0, weightKg) - rate.includedKg - 1e-9));
    return rate.basePrice + extraKg * rate.extraKgPrice;
}

/** Peso de las líneas: pares × peso por par del producto, o el del almacén si el producto no lo tiene. */
export function linesWeight(lines: ReadonlyArray<{ quantity: number; pairWeightKg?: number | null }>, defaultPairWeightKg: number) {
    const total = lines.reduce((sum, line) => sum + line.quantity * (line.pairWeightKg && line.pairWeightKg > 0 ? line.pairWeightKg : defaultPairWeightKg), 0);
    return Math.round(total * 1000) / 1000;
}

/**
 * Envío comunitario solo si hay al menos dos talleres y todos se adscribieron. Si uno no lo hizo, cada taller cobra
 * el envío de sus productos.
 */
export function usesCommunityShipping(workshops: ReadonlyArray<{ communityShipping: boolean }>) {
    return workshops.length >= 2 && workshops.every(workshop => workshop.communityShipping);
}

/**
 * ECOMM-156: talleres del carrito que van en el envío comunitario. Se agrupan los que lo tienen activado si son dos o
 * más; los demás (o uno solo con envío comunitario) envían por separado.
 */
export function communityChannelIds(workshops: ReadonlyArray<{ channelId: string; communityShipping: boolean }>): string[] {
    const members = workshops.filter(workshop => workshop.communityShipping).map(workshop => workshop.channelId);
    return members.length >= 2 ? members : [];
}

/**
 * ECOMM-160: reparte el envío comunitario en partes iguales entre los talleres del grupo (antes, según el peso). Los
 * centavos que sobran por redondeo van al taller que consolida (o al primero), así la suma es exacta.
 */
export function apportionEqually(total: number, keys: readonly string[], remainderTo?: string): Map<string, number> {
    const result = new Map<string, number>();
    if (!keys.length) return result;
    const share = Math.floor(total / keys.length);
    for (const key of keys) result.set(key, share);
    const target = remainderTo && result.has(remainderTo) ? remainderTo : keys[0];
    result.set(target, share + total - share * keys.length);
    return result;
}

/** Tarifas válidas: una por zona conocida, números enteros no negativos y textos cortos. */
export function validRates(value: unknown): CarrierRate[] {
    if (!Array.isArray(value)) throw new Error('Las tarifas deben ser una lista.');
    const seen = new Set<string>();
    return value.map(item => {
        const rate = item as Partial<CarrierRate>;
        if (!rate || !SHIPPING_ZONES.includes(rate.zone as ShippingZone)) throw new Error('Zona de tarifa desconocida.');
        if (seen.has(rate.zone!)) throw new Error(`La zona ${ZONE_LABELS[rate.zone as ShippingZone]} está repetida.`);
        seen.add(rate.zone!);
        const money = (amount: unknown) => {
            if (typeof amount !== 'number' || !Number.isInteger(amount) || amount < 0 || amount > 100000) throw new Error('Cada precio debe estar entre 0 y 1000 dólares.');
            return amount;
        };
        const includedKg = Number(rate.includedKg);
        if (!Number.isFinite(includedKg) || includedKg < 0 || includedKg > 100) throw new Error('El peso incluido debe estar entre 0 y 100 kg.');
        return { zone: rate.zone as ShippingZone, includedKg, basePrice: money(rate.basePrice), extraKgPrice: money(rate.extraKgPrice), days: String(rate.days ?? '').trim().slice(0, 60) };
    });
}

// ----- ECOMM-138 -----

/** Tipos de transportista: operadoras de courier, encomiendas en cooperativas de bus y entrega propia del taller. */
export const CARRIER_KINDS = ['COURIER', 'BUS', 'OWN_DELIVERY'] as const;
export type CarrierKind = typeof CARRIER_KINDS[number];
export const CARRIER_KIND_LABELS: Record<CarrierKind, string> = {
    COURIER: 'Operadoras de courier',
    BUS: 'Encomiendas en cooperativas de bus',
    OWN_DELIVERY: 'Entrega propia del taller',
};
export const isCarrierKind = (value: unknown): value is CarrierKind => CARRIER_KINDS.includes(value as CarrierKind);

/** Los talleres envían desde la provincia de Tungurahua; el cantón se elige de esta lista. */
export const ORIGIN_PROVINCE = 'Tungurahua';
export const TUNGURAHUA_CANTONS = ['Ambato', 'Baños de Agua Santa', 'Cevallos', 'Mocha', 'Patate', 'Quero', 'San Pedro de Pelileo', 'Santiago de Píllaro', 'Tisaleo'] as const;
/** Cantón de la lista con su escritura oficial, o null si no es de Tungurahua. */
export function tungurahuaCanton(value: string | null | undefined): string | null {
    const wanted = normalizePlace(value);
    return TUNGURAHUA_CANTONS.find(canton => normalizePlace(canton) === wanted) ?? null;
}

/** Nombres de las provincias con tildes, para mostrarlos. */
export const PROVINCE_LABELS: Record<string, string> = {
    azuay: 'Azuay', bolivar: 'Bolívar', canar: 'Cañar', carchi: 'Carchi', chimborazo: 'Chimborazo', cotopaxi: 'Cotopaxi', 'el oro': 'El Oro',
    esmeraldas: 'Esmeraldas', galapagos: 'Galápagos', guayas: 'Guayas', imbabura: 'Imbabura', loja: 'Loja', 'los rios': 'Los Ríos', manabi: 'Manabí',
    'morona santiago': 'Morona Santiago', napo: 'Napo', orellana: 'Orellana', pastaza: 'Pastaza', pichincha: 'Pichincha', 'santa elena': 'Santa Elena',
    'santo domingo de los tsachilas': 'Santo Domingo de los Tsáchilas', sucumbios: 'Sucumbíos', tungurahua: 'Tungurahua', 'zamora chinchipe': 'Zamora Chinchipe',
};

/** Peso: los almacenistas lo escriben en libras con dos decimales; el sistema calcula en kg. */
export const KG_PER_LB = 0.45359237;
export const PAIR_WEIGHT_LIMITS_LB = { min: 0.1, max: 44, step: 0.05 } as const;
export const kgToLb = (kg: number) => Math.round((kg / KG_PER_LB) * 100) / 100;
export const lbToKg = (lb: number) => Math.round(lb * KG_PER_LB * 100000) / 100000;

/** Detalle del costo de un envío, para la calculadora; null si el transportista no llega a la zona. */
export function shippingCostDetail(rates: readonly CarrierRate[], zone: ShippingZone, weightKg: number) {
    const rate = rates.find(item => item.zone === zone);
    if (!rate) return null;
    const extraKg = Math.max(0, Math.ceil(Math.max(0, weightKg) - rate.includedKg - 1e-9));
    return { basePrice: rate.basePrice, includedKg: rate.includedKg, extraKg, extraKgPrice: rate.extraKgPrice, days: rate.days, total: rate.basePrice + extraKg * rate.extraKgPrice };
}

/** Pares de referencia de las tablas: lo que suelen pesar 1 o 2 pares de zapatos con su caja. */
export const REFERENCE_PAIRS = [1, 2] as const;

export type ProvinceRateRow = { key: string; label: string; zone: ShippingZone; costs: Record<string, number | null> };

/**
 * Tabla referencial del costo hacia cada provincia, por transportista, para un peso. La primera fila es el propio
 * cantón de origen (zona local); Tungurahua cuenta como provincial (otro cantón).
 */
export function provinceRateTable(carriers: ReadonlyArray<{ id: string; rates: readonly CarrierRate[] }>, origin: { province: string; canton: string }, weightKg: number): ProvinceRateRow[] {
    const row = (key: string, label: string, zone: ShippingZone): ProvinceRateRow => ({
        key, label, zone, costs: Object.fromEntries(carriers.map(carrier => [carrier.id, shippingCost(carrier.rates, zone, weightKg)])),
    });
    const provinces = [...ECUADOR_PROVINCES].sort((a, b) => PROVINCE_LABELS[a].localeCompare(PROVINCE_LABELS[b], 'es'));
    return [
        row('local', `${origin.canton} (mismo cantón)`, 'LOCAL'),
        ...provinces.map(province => row(province, PROVINCE_LABELS[province], shippingZone(origin, { province, city: '' }))),
    ];
}

// ----- ECOMM-150 -----

/**
 * Destino al que el taller entrega por su cuenta: una provincia entera (`canton` nulo) o un cantón, con su costo en
 * centavos (0 = gratis) y el plazo.
 */
export type CoverageArea = { province: string; canton: string | null; price: number; days: string };
export const COVERAGE_LIMIT = 300;

/** Cobertura válida: provincias y cantones del Ecuador, sin repetidos y con precios de 0 a 1000 dólares. */
export function validCoverage(value: unknown, cantonsOf: (province: string) => readonly string[]): CoverageArea[] {
    if (!Array.isArray(value)) throw new Error('La cobertura debe ser una lista.');
    if (value.length > COVERAGE_LIMIT) throw new Error(`La cobertura admite hasta ${COVERAGE_LIMIT} destinos.`);
    const seen = new Set<string>();
    return value.map(item => {
        const area = item as Partial<CoverageArea>;
        const province = normalizePlace(area?.province);
        if (!ECUADOR_PROVINCES.includes(province)) throw new Error('Elige una provincia del Ecuador.');
        const wanted = area?.canton == null || String(area.canton).trim() === '' ? null : normalizePlace(area.canton);
        const canton = wanted == null ? null : cantonsOf(province).find(name => normalizePlace(name) === wanted) ?? null;
        if (wanted != null && !canton) throw new Error(`El cantón no es de ${PROVINCE_LABELS[province]}.`);
        const key = `${province}|${canton ?? '*'}`;
        if (seen.has(key)) throw new Error(`${canton ? `${canton} (${PROVINCE_LABELS[province]})` : `Toda la provincia de ${PROVINCE_LABELS[province]}`} está repetido.`);
        seen.add(key);
        const price = area?.price;
        if (typeof price !== 'number' || !Number.isInteger(price) || price < 0 || price > 100000) throw new Error('Cada costo debe estar entre 0 (gratis) y 1000 dólares.');
        return { province, canton, price, days: String(area?.days ?? '').trim().slice(0, 60) };
    });
}

/** Costo de la entrega propia hacia un destino: primero el cantón exacto y, si no, la provincia entera. */
export function coverageMatch(coverage: readonly CoverageArea[] | null | undefined, destination: { province?: string | null; city?: string | null }) {
    if (!coverage?.length) return null;
    const province = normalizePlace(destination.province);
    const city = normalizePlace(destination.city);
    const inProvince = coverage.filter(area => normalizePlace(area.province) === province);
    return inProvince.find(area => area.canton != null && normalizePlace(area.canton) === city) ?? inProvince.find(area => area.canton == null) ?? null;
}

/**
 * Turno rotativo del envío comunitario: consolida el primer almacén adscrito (en orden estable) que aún no tuvo turno en
 * el ciclo. Cuando todos lo tuvieron, empieza un ciclo nuevo. Así se sabe quién va después.
 */
export function nextInRotation<T extends { channelId: string }>(attached: readonly T[], served: ReadonlySet<string>): { member: T; newRound: boolean } | null {
    if (!attached.length) return null;
    const pending = attached.find(item => !served.has(item.channelId));
    return pending ? { member: pending, newRound: false } : { member: attached[0], newRound: true };
}

/**
 * ECOMM-198: tiempos de entrega que el almacén elige para cada destino de su entrega propia (antes era texto libre).
 * Los valores anteriores fuera de la lista se conservan al editar.
 */
export const DELIVERY_TIME_OPTIONS = ['El mismo día', '1 día', '1 a 2 días', '2 a 3 días', '3 a 5 días', '5 a 7 días'] as const;

/** Opciones del selector: las de la lista y, si el destino tenía otro texto, ese texto al final. */
export function deliveryTimeChoices(current: string): string[] {
    const value = current.trim();
    return value && !(DELIVERY_TIME_OPTIONS as readonly string[]).includes(value) ? [...DELIVERY_TIME_OPTIONS, value] : [...DELIVERY_TIME_OPTIONS];
}

/**
 * ECOMM-203: servicios que ofrece una operadora de courier. El editor del superadministrador los muestra en una lista,
 * con «Otro» para escribir uno distinto; la operadora no se guarda sin servicio.
 */
export const COURIER_SERVICE_OPTIONS = [
    'Courier nacional',
    'Encomienda nacional puerta a puerta',
    'Entrega en oficina o agencia',
    'Courier express (mismo día)',
] as const;

export type CarrierContacts = { phone: string; mobilePhone: string; whatsapp: string };

/**
 * ECOMM-203: teléfonos de un transportista con formato de Ecuador: fijo `0X XXX XXXX`, celular y WhatsApp `09X XXX XXXX`.
 * Una operadora de courier necesita el fijo o el celular. Devuelve los teléfonos con formato o el mensaje del error.
 */
export function validCarrierContacts(input: Partial<CarrierContacts>, kind: CarrierKind): { value?: CarrierContacts; error?: string } {
    const raw = { phone: String(input.phone ?? '').trim(), mobilePhone: String(input.mobilePhone ?? '').trim(), whatsapp: String(input.whatsapp ?? '').trim() };
    const phone = raw.phone ? formatEcuadorLandline(raw.phone) : '';
    if (phone === null) return { error: 'El teléfono fijo debe tener 9 dígitos con el código de provincia, por ejemplo 03 274 1234.' };
    const mobilePhone = raw.mobilePhone ? formatEcuadorMobile(raw.mobilePhone) : '';
    if (mobilePhone === null) return { error: 'El celular debe tener 10 dígitos y empezar con 09, por ejemplo 096 264 6958.' };
    const whatsapp = raw.whatsapp ? formatEcuadorMobile(raw.whatsapp) : '';
    if (whatsapp === null) return { error: 'El WhatsApp debe ser un celular de Ecuador, por ejemplo 096 264 6958.' };
    if (kind === 'COURIER' && !phone && !mobilePhone) return { error: 'Escribe el teléfono fijo o el celular de la operadora.' };
    return { value: { phone, mobilePhone, whatsapp } };
}
