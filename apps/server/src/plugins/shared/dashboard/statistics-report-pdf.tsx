import { Document, Fixed, Page, View } from '@formepdf/react';
import { PageNumber } from './pdf/pdfcn/components/page-number/page-number';
import { Section } from './pdf/pdfcn/components/section/section';
import { Text } from './pdf/pdfcn/components/text/text';
import { PdfcnThemeProvider } from './pdf/pdfcn/components/theme-provider';
import { ReportTable } from './pdf/report-table';
import { generatedAt, pdfMetadata } from './pdf/report-layout';
import { A4_LANDSCAPE, BRAND, calzarteTheme } from './pdf/theme';

export type StatisticsReportSection = {
    title: string;
    columns: string[];
    rows: Array<Array<string | number>>;
};

export type StatisticsReportDocument = {
    title: string;
    channel: string;
    period: string;
    scope: string;
    metrics?: Array<[string, string | number]>;
    sections: StatisticsReportSection[];
    note?: string;
};

const page = calzarteTheme.spacing.page;

/**
 * Informe estadístico en PDF (ECOMM-86): componentes de pdfcn sobre Forme, A4 horizontal. Las tablas repiten su
 * encabezado en cada página y el pie lleva «Página X de Y». Lo usan Estadísticas y la nota de entrega de Bodega.
 */
function StatisticsReportContent({ report, generated = generatedAt() }: { report: StatisticsReportDocument; generated?: string }) {
    return <Document title={pdfMetadata(report.title)} author={pdfMetadata(BRAND)} subject={pdfMetadata(`${report.channel} - ${report.period}`)} creator="CalzArte" lang="es-EC">
        <Page size={A4_LANDSCAPE} margin={[page.marginTop, page.marginRight, page.marginBottom, page.marginLeft]}>
            <Fixed position="footer">
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: calzarteTheme.colors.border, paddingTop: 6 }}>
                    <View style={{ flex: 1 }}><Text variant="xs" color="mutedForeground">{`${BRAND} · ${report.channel}`}</Text></View>
                    <View style={{ width: 120 }}><PageNumber format="Página {page} de {total}" align="right" size="xs" /></View>
                </View>
            </Fixed>
            <View style={{ borderBottomWidth: 2, borderBottomColor: calzarteTheme.colors.primary, paddingBottom: 8, marginBottom: 12 }}>
                <Text variant="xs" weight="bold" color="primary" transform="uppercase">CalzArte · Informe</Text>
                <Text variant="2xl" weight="bold">{report.title}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 16 }}>
                {([['Canal', report.channel || '—'], ['Período', report.period], ['Alcance', report.scope], ['Generado', generated]] as const).map(([key, value]) => <View key={key} style={{ flex: 1 }}>
                    <Text variant="xs" color="mutedForeground">{key}</Text>
                    <Text variant="sm" weight="semibold">{value}</Text>
                </View>)}
            </View>
            {report.metrics?.length ? <Section spacing="sm">
                <Text variant="lg" weight="bold">Resumen</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {report.metrics.map(([key, value]) => <View key={key} wrap={false} style={{ width: 180, borderWidth: 0.75, borderColor: calzarteTheme.colors.border, borderRadius: 4, padding: 8 }}>
                        <Text variant="xs" color="mutedForeground">{key}</Text>
                        <Text variant="lg" weight="bold">{String(value)}</Text>
                    </View>)}
                </View>
            </Section> : null}
            {report.sections.filter(section => section.columns.length).map((section, index) => <Section key={index} spacing="md">
                <Text variant="lg" weight="bold">{section.title}</Text>
                {section.rows.length
                    ? <ReportTable columns={section.columns} rows={section.rows} />
                    : <Text variant="sm" color="mutedForeground">Sin datos para los filtros seleccionados.</Text>}
            </Section>)}
            {report.note ? <Text variant="xs" color="mutedForeground">{report.note}</Text> : null}
        </Page>
    </Document>;
}

/** pdfcn: el tema se fija antes de serializar, así que el proveedor envuelve al componente que devuelve el documento. */
export function StatisticsReportPdf(props: Parameters<typeof StatisticsReportContent>[0]) {
    return <PdfcnThemeProvider theme={calzarteTheme}><StatisticsReportContent {...props} /></PdfcnThemeProvider>;
}
