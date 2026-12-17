import {starFill} from './rating';
import {StarShape} from './star-shape';

/** Cinco estrellas de solo lectura (ECOMM-78); `label` describe la calificación para lectores de pantalla. */
export function ReviewStars({rating, label, size = 'size-4'}: {rating: number; label: string; size?: string}) {
    return <span className="inline-flex items-center gap-0.5" role="img" aria-label={label}>
        {starFill(rating).map((fill, index) => <span key={index} className={`relative inline-block ${size}`} aria-hidden="true">
            <StarShape filled={false} className="absolute inset-0"/>
            {fill !== 'empty' && <span className="absolute inset-0 overflow-hidden" style={fill === 'half' ? {width: '50%'} : undefined}>
                <StarShape filled className={size}/>
            </span>}
        </span>)}
    </span>;
}
