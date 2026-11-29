import { areaContentBox } from '../label-renderer';
import { COLUMNS, ROWS, SCALE, type GridArea } from '../labeling-model';

export function SelectedSpacing({
    area,
    widthMm,
    heightMm,
    density,
    labelMargin,
}: {
    area: GridArea;
    widthMm: number;
    heightMm: number;
    density: number;
    labelMargin: number;
}) {
    const grid = { fromColumn: area.fromColumn, toColumn: area.toColumn, fromRow: area.fromRow, toRow: area.toRow };
    const box = areaContentBox(widthMm * SCALE, heightMm * SCALE, grid, area.marginMm, area.paddingMm, density, labelMargin);
    const outerWidth = (area.toColumn - area.fromColumn + 1) * (widthMm - labelMargin * 2) * SCALE / (COLUMNS * density);
    const outerHeight = (area.toRow - area.fromRow + 1) * (heightMm - labelMargin * 2) * SCALE / (ROWS * density);
    const marginX = Math.max(0, (outerWidth - box.borderWidth) / outerWidth * 50);
    const marginY = Math.max(0, (outerHeight - box.borderHeight) / outerHeight * 50);
    const paddingX = Math.max(0, (box.borderWidth - box.width) / box.borderWidth * 50);
    const paddingY = Math.max(0, (box.borderHeight - box.height) / box.borderHeight * 50);
    const bands = (x: number, y: number, color: string) => <>
        <div className="absolute inset-x-0 top-0" style={{ height: `${y}%`, backgroundColor: color }} />
        <div className="absolute inset-x-0 bottom-0" style={{ height: `${y}%`, backgroundColor: color }} />
        <div className="absolute bottom-0 left-0 top-0" style={{ width: `${x}%`, backgroundColor: color }} />
        <div className="absolute bottom-0 right-0 top-0" style={{ width: `${x}%`, backgroundColor: color }} />
    </>;

    return <div className="pointer-events-none relative z-20" style={{ gridColumn: `${area.fromColumn + 1} / ${area.toColumn + 2}`, gridRow: `${area.fromRow + 1} / ${area.toRow + 2}` }}>
        {bands(marginX, marginY, 'rgba(245, 158, 11, 0.45)')}
        <div className="absolute border border-amber-500/80" style={{ left: `${marginX}%`, right: `${marginX}%`, top: `${marginY}%`, bottom: `${marginY}%` }}>
            {bands(paddingX, paddingY, 'rgba(14, 165, 233, 0.4)')}
        </div>
    </div>;
}
