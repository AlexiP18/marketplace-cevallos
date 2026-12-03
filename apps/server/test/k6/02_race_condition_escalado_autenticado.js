/**
 * RNF-MV-01 a escala (500 y 1000 VUs): la misma ráfaga HTTP autenticada de 01_race_condition_100vus_autenticado.js
 * (setup() con sesión, carrito, dirección y envío por VU; ráfaga de reserveMarketplaceCheckout y seguimiento con
 * marketplaceCheckoutJob(wait: true)).
 *
 * Diferencia con el guion de 100 VUs: los umbrales de k6 juzgan solo la integridad (sin errores HTTP, aprobadas = mín(stock,
 * VUs), rechazadas por INSUFFICIENT_STOCK = el resto, ninguna respuesta inesperada). La latencia se registra (p50, p95,
 * p99, máx.) sin umbral: el criterio de 250 ms de RNF-MV-03 se mide en marketplace-latency.benchmark.ts con 100 carritos.
 *
 * Lo ejecuta test/k6-reservation.campaign.ts con K6_SCRIPT=02_race_condition_escalado_autenticado.js sobre una copia
 * temporal de PostgreSQL; no usar contra producción.
 */
import base, { setup as baseSetup } from './01_race_condition_100vus_autenticado.js';

const VUS = Number(__ENV.VUS || 500);
const STOCK = Number(__ENV.STOCK);
const APPROVED = Math.min(STOCK, VUS);

export const options = {
    // La preparación es secuencial (5 peticiones por VU): con 1000 VUs tarda varios minutos.
    setupTimeout: '1800s',
    summaryTrendStats: ['min', 'avg', 'med', 'p(50)', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
    scenarios: { rafaga: { executor: 'per-vu-iterations', vus: VUS, iterations: 1, maxDuration: '900s' } },
    thresholds: {
        http_req_failed: ['rate==0'],
        'http_req_failed{fase:reserva}': ['rate==0'],
        'http_req_duration{fase:reserva}': ['p(95)>=0'],
        'http_reqs{fase:reserva}': ['count>=0'],
        reserva_admision_ms: ['p(95)>=0'],
        reservas_aprobadas: [`count==${APPROVED}`],
        reservas_rechazadas_insufficient_stock: [`count==${VUS - APPROVED}`],
        reservas_respuesta_inesperada: ['count==0'],
        checks: ['rate==1'],
    },
};

export function setup() {
    return baseSetup();
}

export default function (sessions) {
    base(sessions);
}
