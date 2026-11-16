import { Document, Fixed, Page, View } from '@formepdf/react';
import { KeyValue } from '../../shared/dashboard/pdf/pdfcn/components/key-value/key-value';
import { PageNumber } from '../../shared/dashboard/pdf/pdfcn/components/page-number/page-number';
import { Section } from '../../shared/dashboard/pdf/pdfcn/components/section/section';
import { Text } from '../../shared/dashboard/pdf/pdfcn/components/text/text';
import { PdfcnThemeProvider } from '../../shared/dashboard/pdf/pdfcn/components/theme-provider';
import { ReportTable } from '../../shared/dashboard/pdf/report-table';
import { generatedAt, pdfMetadata } from '../../shared/dashboard/pdf/report-layout';
import { A4_PORTRAIT, BRAND, calzarteTheme } from '../../shared/dashboard/pdf/theme';

/** Datos de la nota de entrega ya formateados (importes con moneda). */
export interface DeliveryNote {
    code: string;
    date: string;
    workshop: string;
    order: { code: string; customer: string; email: string; address: string; total: string };
    carrier: string;
    trackingCode: string;
    lines: Array<{ sku: string; name: string; quantity: number; total: string }>;
}

const page = calzarteTheme.spacing.page;

/**
 * Nota de entrega de un pedido despachado (ECOMM-86): el recibo que acompaña los pares. Componentes de pdfcn sobre
 * Forme, A4 vertical, con los datos del pedido y del envío, la tabla de pares con su total y la firma de recepción.
 */
function DeliveryNoteContent({ note, generated = generatedAt() }: { note: DeliveryNote; generated?: string }) {
    const pairs = note.lines.reduce((sum, line) => sum + line.quantity, 0);
    return <Document title={pdfMetadata(`Nota de entrega ${note.code}`)} author={pdfMetadata(BRAND)} subject={pdfMetadata(`Pedido ${note.order.code}`)} creator="CalzArte" lang="es-EC">
        <Page size={A4_PORTRAIT} margin={[page.marginTop, page.marginRight, page.marginBottom, page.marginLeft]}>
            <Fixed position="footer">
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 0.5, borderTopColor: calzarteTheme.colors.border, paddingTop: 6 }}>
                    <View style={{ flex: 1 }}><Text variant="xs" color="mutedForeground">{`${BRAND} · Generado: ${generated}`}</Text></View>
                    <View style={{ width: 90 }}><PageNumber format="Página {page} de {total}" align="right" size="xs" /></View>
                </View>
            </Fixed>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', borderBottomWidth: 2, borderBottomColor: calzarteTheme.colors.primary, paddingBottom: 8, marginBottom: 14 }}>
                <View>
                    <Text variant="xs" weight="bold" color="primary" transform="uppercase">{note.workshop}</Text>
                    <Text variant="2xl" weight="bold">Nota de entrega</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                    <Text variant="lg" weight="bold">{note.code}</Text>
                    <Text variant="sm" color="mutedForeground">{note.date}</Text>
                </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 18 }}>
                <View style={{ flex: 1 }}>
                    <Text variant="sm" weight="bold">Cliente</Text>
                    <KeyValue direction="vertical" size="sm" items={[
                        { key: 'Nombre', value: note.order.customer || '—' },
                        { key: 'Correo', value: note.order.email || '—' },
                        { key: 'Dirección', value: note.order.address || '—' },
                    ]} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text variant="sm" weight="bold">Envío</Text>
                    <KeyValue direction="vertical" size="sm" items={[
                        { key: 'Pedido', value: note.order.code },
                        { key: 'Transportista', value: note.carrier || '—' },
                        { key: 'Guía', value: note.trackingCode || '—' },
                    ]} />
                </View>
            </View>
            <Section spacing="md">
                <Text variant="lg" weight="bold">Pares despachados</Text>
                <ReportTable columns={['SKU', 'Variante', 'Cantidad', 'Importe']}
                             rows={note.lines.map(line => [line.sku, line.name, line.quantity, line.total])}
                             footer={['', 'Total del pedido', pairs, note.order.total]} />
            </Section>
            <View style={{ flexDirection: 'row', gap: 36, marginTop: 36 }} wrap={false}>
                {['Entregado por', 'Recibí conforme (nombre y cédula)'].map(label => <View key={label} style={{ flex: 1, borderTopWidth: 0.75, borderTopColor: calzarteTheme.colors.foreground, paddingTop: 4 }}>
                    <Text variant="xs" color="mutedForeground">{label}</Text>
                </View>)}
            </View>
        </Page>
    </Document>;
}

/** pdfcn: el tema se fija antes de serializar, así que el proveedor envuelve al componente que devuelve el documento. */
export function DeliveryNotePdf(props: Parameters<typeof DeliveryNoteContent>[0]) {
    return <PdfcnThemeProvider theme={calzarteTheme}><DeliveryNoteContent {...props} /></PdfcnThemeProvider>;
}
