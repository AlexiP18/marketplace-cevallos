import {Star} from 'lucide-react';
import {starFill} from './rating';

/** Cinco estrellas de solo lectura (ECOMM-78); `label` describe la calificación para lectores de pantalla. */
export function ReviewStars({rating, label, size = 'size-4'}: {rating: number; label: string; size?: string}) {
    return <span className="inline-flex items-center gap-0.5" role="img" aria-label={label}>
        {starFill(rating).map((fill, index) => <span key={index} className={`relative inline-block ${size}`} aria-hidden="true">
            <Star className={`absolute inset-0 ${size} text-amber-500/35`}/>
            {fill !== 'empty' && <span className="absolute inset-0 overflow-hidden" style={fill === 'half' ? {width: '50%'} : undefined}>
                <Star className={`${size} fill-amber-400 text-amber-500`}/>
            </span>}
        </span>)}
    </span>;
}
