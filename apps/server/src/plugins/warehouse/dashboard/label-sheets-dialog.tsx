import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@vendure/dashboard';
import { Link } from '@tanstack/react-router';
import type { LabelSheet } from './pending-reception';

/** Etiquetas trabaja con un producto por hoja: con varios productos, un enlace para cada uno. */
export function LabelSheetsDialog({ sheets, onClose }: { sheets: LabelSheet[]; onClose: () => void }) {
    return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Etiquetas por producto</DialogTitle><DialogDescription>Cada producto se imprime en su propio PDF. Se abren en otra pestaña para que no pierdas lo elegido.</DialogDescription></DialogHeader>
        <ul className="divide-y rounded-md border">{sheets.map(sheet => <li key={sheet.key}>
            <Link to="/etiquetas" search={sheet.search as never} target="_blank" className="flex min-h-11 items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                <span className="font-medium underline underline-offset-4">{sheet.title}</span><span className="shrink-0 text-muted-foreground">{sheet.pairs === 1 ? '1 par' : `${sheet.pairs} pares`}</span>
            </Link></li>)}</ul>
        <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cerrar</Button></DialogFooter>
    </DialogContent></Dialog>;
}
