import type { CarrierKind, CarrierRate, ShippingZone } from './shipping-rules';

/**
 * ECOMM-118: lista base de transportistas para talleres de Cevallos (Tungurahua). Las tarifas son REFERENCIALES, en
 * centavos de dólar: precio base hasta el peso incluido y valor por kg adicional, según la zona.
 * ECOMM-138: solo el superadministrador agrega transportistas y edita sus tarifas; cada taller elige cuáles ofrece y
 * solo ajusta el costo de su entrega propia. No incluye teléfonos: el superadministrador registra el contacto.
 */
export type BaseCarrier = { code: string; kind: CarrierKind; name: string; service: string; website: string; notes: string; rates: CarrierRate[] };

const rate = (zone: ShippingZone, includedKg: number, base: number, extra: number, days: string): CarrierRate => ({ zone, includedKg, basePrice: base, extraKgPrice: extra, days });

export const BASE_CARRIERS: BaseCarrier[] = [
    {
        code: 'servientrega', kind: 'COURIER', name: 'Servientrega', service: 'Encomienda nacional puerta a puerta', website: 'https://www.servientrega.com.ec',
        notes: 'Tarifas referenciales. Confírmalas con tu oficina de Servientrega.',
        rates: [rate('LOCAL', 2, 250, 75, '1 día hábil'), rate('PROVINCIAL', 2, 300, 90, '1 día hábil'), rate('REGIONAL', 2, 400, 110, '1 a 2 días hábiles'), rate('NACIONAL', 2, 550, 140, '2 a 3 días hábiles'), rate('GALAPAGOS', 2, 1400, 400, '5 a 8 días hábiles')],
    },
    {
        code: 'tramaco', kind: 'COURIER', name: 'Tramaco Express', service: 'Courier nacional', website: 'https://www.tramaco.com.ec',
        notes: 'Tarifas referenciales. Confírmalas con tu oficina de Tramaco.',
        rates: [rate('LOCAL', 2, 275, 75, '1 día hábil'), rate('PROVINCIAL', 2, 325, 90, '1 día hábil'), rate('REGIONAL', 2, 425, 115, '1 a 2 días hábiles'), rate('NACIONAL', 2, 575, 145, '2 a 3 días hábiles'), rate('GALAPAGOS', 2, 1500, 420, '5 a 8 días hábiles')],
    },
    {
        code: 'laar', kind: 'COURIER', name: 'Laar Courier', service: 'Courier nacional', website: 'https://www.laarcourier.com',
        notes: 'Tarifas referenciales. Confírmalas con tu oficina de Laar Courier.',
        rates: [rate('LOCAL', 2, 250, 80, '1 día hábil'), rate('PROVINCIAL', 2, 325, 95, '1 día hábil'), rate('REGIONAL', 2, 450, 120, '1 a 2 días hábiles'), rate('NACIONAL', 2, 600, 150, '2 a 3 días hábiles'), rate('GALAPAGOS', 2, 1600, 450, '6 a 9 días hábiles')],
    },
    {
        code: 'urbano', kind: 'COURIER', name: 'Urbano Express', service: 'Courier nacional', website: 'https://www.urbano.com.ec',
        notes: 'Tarifas referenciales. Sin cobertura en Galápagos en la lista base.',
        rates: [rate('LOCAL', 2, 225, 70, '1 día hábil'), rate('PROVINCIAL', 2, 300, 85, '1 a 2 días hábiles'), rate('REGIONAL', 2, 400, 105, '2 días hábiles'), rate('NACIONAL', 2, 525, 135, '2 a 4 días hábiles')],
    },
    {
        code: 'cooperativa-bus', kind: 'BUS', name: 'Encomienda en cooperativa de bus', service: 'Retiro en la terminal de destino',
        website: '', notes: 'Tarifas referenciales. El comprador retira el paquete en la terminal; indica la cooperativa y el horario.',
        rates: [rate('PROVINCIAL', 5, 200, 50, 'El mismo día'), rate('REGIONAL', 5, 300, 60, '1 día'), rate('NACIONAL', 5, 450, 80, '1 a 2 días')],
    },
    {
        code: 'entrega-taller', kind: 'OWN_DELIVERY', name: 'Entrega propia del taller', service: 'El taller entrega en persona',
        website: '', notes: 'Solo en Cevallos y en Tungurahua. Ajusta el precio a tu recorrido.',
        rates: [rate('LOCAL', 10, 100, 0, 'El mismo día'), rate('PROVINCIAL', 10, 250, 0, '1 día')],
    },
];
