import DOMPurify from 'isomorphic-dompurify';
import {imageShapeStyle} from './image-shape.mjs';

export function safeHtml(html: string) {
    return imageShapeStyle(DOMPurify.sanitize(html, { USE_PROFILES: { html: true }, FORBID_TAGS: ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed'], FORBID_ATTR: ['style'] }));
}
