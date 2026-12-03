import {Link} from '@/platform/i18n/navigation';
import type {LegalBlock} from './types';

/**
 * Bloques de un documento legal (ECOMM-134). El texto llega del servidor como datos (nunca como HTML) y se muestra
 * tal cual; los enlaces solo pueden ser rutas internas de la tienda y abren en otra pestaña.
 */
export function LegalBlocks({blocks}: {blocks: LegalBlock[]}) {
    return <div className="space-y-3 text-sm leading-relaxed text-foreground">
        {blocks.map((block, index) => {
            if (block.type === 'heading') return <h3 key={index} className="pt-2 font-semibold">{block.text}</h3>;
            if (block.type === 'paragraph') return <p key={index} className="text-justify">{block.text}</p>;
            if (block.type === 'link') {
                if (!block.href.startsWith('/') || block.href.startsWith('//')) return null;
                return <p key={index}>
                    <Link href={block.href} target="_blank" rel="noopener" className="font-medium text-primary underline underline-offset-4">{block.text}</Link>
                </p>;
            }
            const List = block.ordered ? 'ol' : 'ul';
            return <List key={index} className={`space-y-1.5 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
                {block.items.map((item, itemIndex) => <li key={itemIndex} className="text-justify">{item}</li>)}
            </List>;
        })}
    </div>;
}
