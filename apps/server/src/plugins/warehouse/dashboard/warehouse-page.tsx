import { KardexView } from './kardex-view';
import { PickingView } from './picking-view';
import { ReceiptsView } from './receipts-view';

export function WarehousePage({ tab }: { tab: 'receipts' | 'picking' | 'kardex' }) {
    return tab === 'receipts' ? <ReceiptsView /> : tab === 'picking' ? <PickingView /> : <KardexView />;
}
