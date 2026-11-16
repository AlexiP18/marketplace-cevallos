import { Cell, Row, Table, Text } from '@formepdf/react';
import { usePdfcnTheme } from './pdfcn/components/theme-provider';
import { createTableStyles } from './pdfcn/components/table/table.styles';
import { columnFractions } from './report-layout';

export type ReportCell = string | number;

/**
 * Tabla de los informes con la tabla nativa de Forme: su encabezado se repite en cada página y las filas no se
 * parten. Los estilos son los de la variante «line» de pdfcn. Los números se alinean a la derecha.
 */
export function ReportTable({ columns, rows, footer }: { columns: string[]; rows: ReportCell[][]; footer?: ReportCell[] }) {
    const theme = usePdfcnTheme();
    const styles = createTableStyles(theme);
    const align = (value: ReportCell | undefined) => (typeof value === 'number' ? 'right' : 'left') as 'right' | 'left';
    return <Table columns={columnFractions(columns, rows).map(fraction => ({ width: { fraction } }))} style={{ ...styles.table, ...styles.tableLine }}>
        <Row header style={{ ...styles.row, ...styles.rowLine, ...styles.rowHeaderLine }}>
            {columns.map((column, index) => <Cell key={index} style={styles.cell}>
                <Text style={{ ...styles.cellText, ...styles.cellTextHeaderLine, textAlign: align(rows[0]?.[index]) }}>{column}</Text>
            </Cell>)}
        </Row>
        {rows.map((row, rowIndex) => <Row key={rowIndex} style={{ ...styles.row, ...styles.rowLine, ...(rowIndex % 2 ? styles.rowStripe : {}) }}>
            {columns.map((_, index) => <Cell key={index} style={styles.cell}>
                <Text style={{ ...styles.cellText, textAlign: align(row[index]) }}>{String(row[index] ?? '')}</Text>
            </Cell>)}
        </Row>)}
        {footer && <Row style={{ ...styles.row, ...styles.rowFooter }}>
            {columns.map((_, index) => <Cell key={index} style={styles.cell}>
                <Text style={{ ...styles.cellText, ...styles.cellTextFooter, textAlign: align(footer[index]) }}>{String(footer[index] ?? '')}</Text>
            </Cell>)}
        </Row>}
    </Table>;
}
