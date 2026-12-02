/**
 * RNF-MV-01 / RNF-MV-03 (ECOMM-182): ráfaga HTTP de reservas con compradores autenticados contra /shop-api.
 *
 * setup() prepara, fuera de la ventana medida, un comprador con sesión y carrito por cada VU. La ráfaga dispara
 * reserveMarketplaceCheckout desde todos los VU a la vez y después sigue marketplaceCheckoutJob(wait: true) hasta
 * el estado final. Lo ejecuta test/k6-reservation.campaign.ts sobre una copia temporal de PostgreSQL; no usar contra producción.
 *
 * Variables: SHOP_API, VARIANT_ID, STOCK, VUS, PASSWORD, EMAILS (archivo JSON con los correos de los compradores).
 */
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const VUS = Number(__ENV.VUS || 100);
const STOCK = Number(__ENV.STOCK);
const APPROVED = Math.min(STOCK, VUS);
const emails = JSON.parse(open(__ENV.EMAILS));

const admission = new Trend('reserva_admision_ms', true);
const total = new Trend('reserva_total_hasta_final_ms', true);
const burstStart = new Trend('rafaga_inicio_epoch_ms');
const burstDecided = new Trend('rafaga_decision_epoch_ms');
const approved = new Counter('reservas_aprobadas');
const rejected = new Counter('reservas_rechazadas_insufficient_stock');
const unexpected = new Counter('reservas_respuesta_inesperada');

export const options = {
    setupTimeout: '600s',
    summaryTrendStats: ['min', 'avg', 'med', 'p(50)', 'p(90)', 'p(95)', 'p(99)', 'max', 'count'],
    scenarios: { rafaga: { executor: 'per-vu-iterations', vus: VUS, iterations: 1, maxDuration: '600s' } },
    thresholds: {
        http_req_failed: ['rate==0'],
        'http_req_failed{fase:reserva}': ['rate==0'],
        'http_req_duration{fase:reserva}': ['p(95)<=250'],
        'http_reqs{fase:reserva}': ['count>=0'],
        reserva_admision_ms: ['p(95)<=250'],
        reservas_aprobadas: [`count==${APPROVED}`],
        reservas_rechazadas_insufficient_stock: [`count==${VUS - APPROVED}`],
        reservas_respuesta_inesperada: ['count==0'],
        checks: ['rate==1'],
    },
};

function gql(session, query, fase) {
    const headers = { 'Content-Type': 'application/json', 'Apollo-Require-Preflight': 'true' };
    if (session.token) headers.Authorization = `Bearer ${session.token}`;
    const response = http.post(__ENV.SHOP_API, JSON.stringify({ query }), { headers, tags: { fase, name: fase }, timeout: '120s' });
    const token = response.headers['Vendure-Auth-Token'];
    if (token) session.token = token;
    return { response, body: response.status === 200 ? response.json() : null };
}

function must(step, { response, body }) {
    if (!body || body.errors) throw new Error(`${step}: HTTP ${response.status} ${response.body}`);
    return body.data;
}

export function setup() {
    const sessions = [];
    for (let index = 0; index < VUS; index++) {
        const session = { token: '' };
        const login = must('login', gql(session, `mutation { login(username: "${emails[index]}", password: "${__ENV.PASSWORD}") { __typename } }`, 'preparacion')).login;
        if (login.__typename !== 'CurrentUser') throw new Error(`login: ${JSON.stringify(login)}`);
        const order = must('addItemToOrder', gql(session, `mutation { addItemToOrder(productVariantId: "${__ENV.VARIANT_ID}", quantity: 1) { __typename ... on Order { id } ... on ErrorResult { errorCode message } } }`, 'preparacion')).addItemToOrder;
        if (order.__typename !== 'Order') throw new Error(`addItemToOrder: ${JSON.stringify(order)}`);
        must('setOrderShippingAddress', gql(session, 'mutation { setOrderShippingAddress(input: { fullName: "Prueba k6", streetLine1: "Dirección de prueba", city: "Quito", province: "Pichincha", postalCode: "170150", countryCode: "EC" }) { __typename } }', 'preparacion'));
        // ECOMM-118: el envío se elige por taller; reemplaza a setOrderShippingMethod.
        const groups = must('marketplaceShippingOptions', gql(session, '{ marketplaceShippingOptions { groups { channelId options { carrierId } } } }', 'preparacion')).marketplaceShippingOptions.groups;
        const choices = groups.map(group => `{ channelId: "${group.channelId}", carrierId: "${group.options[0].carrierId}" }`).join(',');
        must('setMarketplaceShipping', gql(session, `mutation { setMarketplaceShipping(input: { community: false, choices: [${choices}] }) { mode } }`, 'preparacion'));
        sessions.push({ token: session.token, orderId: order.id });
    }
    return sessions;
}

export default function (sessions) {
    const session = sessions[__VU - 1];
    const start = Date.now();
    burstStart.add(start);
    const { response, body } = gql(session, 'mutation { reserveMarketplaceCheckout { id state result errorCode message } }', 'reserva');
    admission.add(response.timings.duration);
    const admitted = body && body.data && body.data.reserveMarketplaceCheckout;
    check(response, { 'reserveMarketplaceCheckout responde 200 sin errores GraphQL': () => !!admitted && !body.errors });
    if (!admitted) { unexpected.add(1); console.log(`RESERVA ${JSON.stringify({ vu: __VU, orderId: session.orderId, http: response.status, body: response.body })}`); return; }

    let job = admitted, polls = 0;
    const undecided = () => job.errorCode !== 'INSUFFICIENT_STOCK' && !(job.result && job.result.stockConfirmed !== undefined) && job.state !== 'failed';
    while (undecided() && polls++ < 120) job = poll(session, admitted.id) || job;
    burstDecided.add(Date.now());
    const confirmed = !!(job.result && job.result.stockConfirmed === true);
    const outOfStock = job.errorCode === 'INSUFFICIENT_STOCK';
    if (confirmed) approved.add(1); else if (outOfStock) rejected.add(1); else unexpected.add(1);
    const admissionPolls = polls;
    while (job.state !== 'completed' && job.state !== 'failed' && polls++ < 400) { job = poll(session, admitted.id) || job; }
    total.add(Date.now() - start);
    check(job, { 'estado final coherente con la decisión de stock': value => confirmed ? value.state === 'completed' : value.state === 'failed' && outOfStock });
    console.log(`RESERVA ${JSON.stringify({ vu: __VU, orderId: session.orderId, jobId: admitted.id, admisionMs: response.timings.duration, admissionPolls, confirmed, errorCode: job.errorCode, estadoFinal: job.state, totalMs: Date.now() - start })}`);
}

function poll(session, id) {
    const { body } = gql(session, `{ marketplaceCheckoutJob(id: "${id}", wait: true) { id state result errorCode message } }`, 'seguimiento');
    const job = body && body.data && body.data.marketplaceCheckoutJob;
    // La consulta ya espera hasta 1 s en el servidor; la pausa evita un bucle si responde antes.
    if (!job || (job.state !== 'completed' && job.state !== 'failed')) sleep(0.1);
    return job;
}
