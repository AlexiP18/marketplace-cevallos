import {MAP_PARKS, MAP_RAIL, MAP_ROADS, MAP_STATION, MAP_VIEW, type MapStreet} from './cevallos-map';

/**
 * Plano del centro de Cevallos (ECOMM-245) con las calles indicadas resaltadas y rotuladas. Es un dibujo fijo: no pide
 * nada a otros servidores. Para lectores de pantalla es una imagen; `label` dice las calles que tienen talleres y
 * `station` es el rótulo de la estación del tren, que solo se ve en escritorio.
 */
export function CevallosPlan({streets, label, station}: {streets: readonly MapStreet[]; label: string; station: string}) {
    return <svg className="town-map" viewBox={`${MAP_VIEW.x} ${MAP_VIEW.y} ${MAP_VIEW.width} ${MAP_VIEW.height}`} role="img" aria-label={label}>
        <path className="town-map-park" d={MAP_PARKS}/>
        <path className="town-map-road" d={MAP_ROADS.lane} strokeWidth="5"/>
        <path className="town-map-road" d={MAP_ROADS.street} strokeWidth="10"/>
        <path className="town-map-road" d={MAP_ROADS.avenue} strokeWidth="13"/>
        <path className="town-map-road" d={MAP_ROADS.main} strokeWidth="17"/>
        {streets.map(street => <path key={street.name} className="town-map-marked" d={street.path} strokeWidth="15"/>)}
        <path className="town-map-rail" d={MAP_RAIL} strokeWidth="3"/>
        <path className="town-map-rail" d={MAP_RAIL} strokeWidth="12" strokeDasharray="2.5 13"/>
        <path className="town-map-station" d={MAP_STATION}/>
        <text className="town-map-name town-map-place" x="1168" y="785" dominantBaseline="central">{station}</text>
        {streets.map(({name, label: {x, y, angle}}) => <text key={name} className="town-map-name" x={x} y={y} transform={`rotate(${angle} ${x} ${y})`} textAnchor="middle" dominantBaseline="central">{name}</text>)}
    </svg>;
}
