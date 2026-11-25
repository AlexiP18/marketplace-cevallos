import { defineDashboardExtension, type DashboardRouteDefinition } from '@vendure/dashboard';
import { ChartColumnIncreasing } from 'lucide-react';
import { InsightsDateRange, InsightsRows, NoLayoutEditor } from './insights-rows';
import { StatisticsPage } from './statistics-page';

const route: DashboardRouteDefinition = {
    path: '/estadisticas-calzado',
    navMenuItem: { sectionId: 'footwear-statistics', id: 'footwear-statistics-report', title: 'Ventas y demanda', icon: ChartColumnIncreasing, requiresPermission: 'ReadOrder' },
    loader: () => ({ breadcrumb: 'Estadísticas' }),
    component: () => <StatisticsPage />,
};

defineDashboardExtension({
    navSections: [{ id: 'footwear-statistics', title: 'Estadísticas', icon: ChartColumnIncreasing, order: 57 }],
    routes: [route],
    // ECOMM-114: «Perspectivas» en filas (métricas, resumen y últimos pedidos), sin la cuadrícula editable.
    pageBlocks: [{ id: 'insights-rows', location: { pageId: 'insights', column: 'full', position: { blockId: 'widgets', order: 'replace' } }, component: InsightsRows }],
    actionBarItems: [
        { pageId: 'insights', id: 'insights-date-range', component: InsightsDateRange, position: { itemId: 'date-range-picker', order: 'replace' } },
        { pageId: 'insights', id: 'insights-no-layout-editor', component: NoLayoutEditor, position: { itemId: 'edit-layout-button', order: 'replace' } },
    ],
});
