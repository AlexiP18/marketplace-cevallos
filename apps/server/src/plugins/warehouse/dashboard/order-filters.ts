/**
 * ECOMM-192: buscador y filtros de las listas de Pagos y despacho («Por revisar», «Revisado», «Cancelado», «Por
 * despachar» y «Despachados»). Filtran en el navegador los pedidos que ya trajo `warehouseDispatchOrders`; no cambian
 * qué pedidos ve cada canal. Módulo puro (lo prueba node:test).
 */
export type DatePreset = 'all' | 'today' | 'week' | 'month' | 'range';
export type OrderFilters = { query: string; date: DatePreset; from: string; to: string; customer: string; status: string };
export const EMPTY_FILTERS: OrderFilters = { query: '', date: 'all', from: '', to: '', customer: '', status: '' };

type FilterOrder = { code: string; customer: string; email: string; phone?: string; lines: Array<{ name: string; sku: string }> };
/** Fecha que muestra la tarjeta en cada pestaña y valor de «Estado» (o «Transportista») de cada pedido. */
export type FilterFields<T> = { dateOf: (order: T) => string | undefined; statusOf: (order: T) => string };

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const pad = (value: number) => String(value).padStart(2, '0');
const dayOf = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Día local «aaaa-mm-dd» de una fecha ISO; vacío si no hay fecha válida. */
export function localDay(value?: string): string {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : dayOf(date);
}

/** Formas de escribir la fecha con las que se encuentra un pedido: 06/12/2026, 6/12/2026, 2026-12-06 y «6 de diciembre de 2026». */
export function dateTexts(value?: string): string[] {
    const day = localDay(value);
    if (!day) return [];
    const date = new Date(value!);
    const [d, m, y] = [date.getDate(), date.getMonth() + 1, date.getFullYear()];
    const long = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
    const short = new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
    return [day, `${pad(d)}/${pad(m)}/${y}`, `${d}/${m}/${y}`, long, short];
}

/** Cada palabra buscada debe aparecer en el código, el cliente, su correo o celular, un producto o la fecha. */
export function matchesQuery(order: FilterOrder, date: string | undefined, query: string): boolean {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (!words.length) return true;
    const text = normalize([order.code, order.customer, order.email, order.phone ?? '', ...order.lines.map(line => `${line.name} ${line.sku}`), ...dateTexts(date)].join(' | '));
    return words.every(word => text.includes(word));
}

/** «Hoy», «Últimos 7 días» y «Últimos 30 días» cuentan el día de hoy; «Elegir fechas» incluye ambos extremos. */
export function inDateRange(date: string | undefined, filters: Pick<OrderFilters, 'date' | 'from' | 'to'>, now = new Date()): boolean {
    if (filters.date === 'all') return true;
    const day = localDay(date);
    if (!day) return false;
    const daysAgo = (count: number) => dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - count));
    if (filters.date === 'today') return day === daysAgo(0);
    if (filters.date === 'week') return day >= daysAgo(6) && day <= daysAgo(0);
    if (filters.date === 'month') return day >= daysAgo(29) && day <= daysAgo(0);
    return (!filters.from || day >= filters.from) && (!filters.to || day <= filters.to);
}

/** Cliente de un pedido para el filtro: su correo, o su nombre si no hay correo. */
export const customerKey = (order: FilterOrder) => normalize(order.email || order.customer);

export function filterOrders<T extends FilterOrder>(orders: T[], filters: OrderFilters, fields: FilterFields<T>, now = new Date()): T[] {
    return orders.filter(order => {
        const date = fields.dateOf(order);
        return matchesQuery(order, date, filters.query)
            && inDateRange(date, filters, now)
            && (!filters.customer || customerKey(order) === filters.customer)
            && (!filters.status || fields.statusOf(order) === filters.status);
    });
}

/** Clientes de la lista, en orden alfabético. Si dos tienen el mismo nombre, se distinguen por el correo. */
export function customerOptions(orders: FilterOrder[]): Array<{ value: string; label: string }> {
    const byKey = new Map<string, FilterOrder>();
    for (const order of orders) if (!byKey.has(customerKey(order))) byKey.set(customerKey(order), order);
    const names = [...byKey.values()].map(order => order.customer || order.email);
    return [...byKey.entries()]
        .map(([value, order]) => {
            const name = order.customer || order.email;
            const repeated = names.filter(item => item === name).length > 1;
            return { value, label: repeated && order.email ? `${name} · ${order.email}` : name };
        })
        .filter(option => option.value)
        .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/** Valores de «Estado» presentes en la lista, en orden alfabético. */
export function statusOptions<T>(orders: T[], statusOf: (order: T) => string): string[] {
    return [...new Set(orders.map(statusOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
}

/** Cuántos filtros están activos (sin contar el buscador), para el botón «Filtros». */
export const activeFilterCount = (filters: OrderFilters) => [filters.date !== 'all', filters.customer, filters.status].filter(Boolean).length;
export const hasFilters = (filters: OrderFilters) => Boolean(filters.query.trim()) || activeFilterCount(filters) > 0;
