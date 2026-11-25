/**
 * Provincias y cantones de Ecuador para las direcciones de envío (ECOMM-122).
 *
 * Las provincias se registran en Vendure como `Province` hijas del país EC (migración
 * 1791778400000-ecuador-provinces), con su código ISO 3166-2. Vendure no tiene una entidad para ciudades: los 221
 * cantones se sirven desde aquí, por código de provincia, junto con las provincias habilitadas en la base.
 */
export interface EcuadorProvinceData {
    /** Código ISO 3166-2:EC. */
    code: string;
    name: string;
    cities: string[];
}

export const ECUADOR_PROVINCES: EcuadorProvinceData[] = [
    { code: 'EC-A', name: 'Azuay', cities: ['Cuenca', 'Camilo Ponce Enríquez', 'Chordeleg', 'El Pan', 'Girón', 'Guachapala', 'Gualaceo', 'Nabón', 'Oña', 'Paute', 'Pucará', 'San Fernando', 'Santa Isabel', 'Sevilla de Oro', 'Sígsig'] },
    { code: 'EC-B', name: 'Bolívar', cities: ['Guaranda', 'Caluma', 'Chillanes', 'Chimbo', 'Echeandía', 'Las Naves', 'San Miguel'] },
    { code: 'EC-F', name: 'Cañar', cities: ['Azogues', 'Biblián', 'Cañar', 'Déleg', 'El Tambo', 'La Troncal', 'Suscal'] },
    { code: 'EC-C', name: 'Carchi', cities: ['Tulcán', 'Bolívar', 'Espejo', 'Mira', 'Montúfar', 'San Pedro de Huaca'] },
    { code: 'EC-H', name: 'Chimborazo', cities: ['Riobamba', 'Alausí', 'Chambo', 'Chunchi', 'Colta', 'Cumandá', 'Guamote', 'Guano', 'Pallatanga', 'Penipe'] },
    { code: 'EC-X', name: 'Cotopaxi', cities: ['Latacunga', 'La Maná', 'Pangua', 'Pujilí', 'Salcedo', 'Saquisilí', 'Sigchos'] },
    { code: 'EC-O', name: 'El Oro', cities: ['Machala', 'Arenillas', 'Atahualpa', 'Balsas', 'Chilla', 'El Guabo', 'Huaquillas', 'Las Lajas', 'Marcabelí', 'Pasaje', 'Piñas', 'Portovelo', 'Santa Rosa', 'Zaruma'] },
    { code: 'EC-E', name: 'Esmeraldas', cities: ['Esmeraldas', 'Atacames', 'Eloy Alfaro', 'Muisne', 'Quinindé', 'Rioverde', 'San Lorenzo'] },
    { code: 'EC-W', name: 'Galápagos', cities: ['San Cristóbal', 'Isabela', 'Santa Cruz'] },
    { code: 'EC-G', name: 'Guayas', cities: ['Guayaquil', 'Alfredo Baquerizo Moreno', 'Balao', 'Balzar', 'Colimes', 'Coronel Marcelino Maridueña', 'Daule', 'Durán', 'El Empalme', 'El Triunfo', 'General Antonio Elizalde', 'Isidro Ayora', 'Lomas de Sargentillo', 'Milagro', 'Naranjal', 'Naranjito', 'Nobol', 'Palestina', 'Pedro Carbo', 'Playas', 'Salitre', 'Samborondón', 'Santa Lucía', 'Simón Bolívar', 'Yaguachi'] },
    { code: 'EC-I', name: 'Imbabura', cities: ['Ibarra', 'Antonio Ante', 'Cotacachi', 'Otavalo', 'Pimampiro', 'San Miguel de Urcuquí'] },
    { code: 'EC-L', name: 'Loja', cities: ['Loja', 'Calvas', 'Catamayo', 'Celica', 'Chaguarpamba', 'Espíndola', 'Gonzanamá', 'Macará', 'Olmedo', 'Paltas', 'Pindal', 'Puyango', 'Quilanga', 'Saraguro', 'Sozoranga', 'Zapotillo'] },
    { code: 'EC-R', name: 'Los Ríos', cities: ['Babahoyo', 'Baba', 'Buena Fe', 'Mocache', 'Montalvo', 'Palenque', 'Puebloviejo', 'Quevedo', 'Quinsaloma', 'Urdaneta', 'Valencia', 'Ventanas', 'Vinces'] },
    { code: 'EC-M', name: 'Manabí', cities: ['Portoviejo', '24 de Mayo', 'Bolívar', 'Chone', 'El Carmen', 'Flavio Alfaro', 'Jama', 'Jaramijó', 'Jipijapa', 'Junín', 'Manta', 'Montecristi', 'Olmedo', 'Paján', 'Pedernales', 'Pichincha', 'Puerto López', 'Rocafuerte', 'San Vicente', 'Santa Ana', 'Sucre', 'Tosagua'] },
    { code: 'EC-S', name: 'Morona Santiago', cities: ['Morona (Macas)', 'Gualaquiza', 'Huamboya', 'Limón Indanza', 'Logroño', 'Pablo Sexto', 'Palora', 'San Juan Bosco', 'Santiago', 'Sucúa', 'Taisha', 'Tiwintza'] },
    { code: 'EC-N', name: 'Napo', cities: ['Tena', 'Archidona', 'Carlos Julio Arosemena Tola', 'El Chaco', 'Quijos'] },
    { code: 'EC-D', name: 'Orellana', cities: ['Francisco de Orellana (El Coca)', 'Aguarico', 'La Joya de los Sachas', 'Loreto'] },
    { code: 'EC-Y', name: 'Pastaza', cities: ['Pastaza (Puyo)', 'Arajuno', 'Mera', 'Santa Clara'] },
    { code: 'EC-P', name: 'Pichincha', cities: ['Quito', 'Cayambe', 'Mejía', 'Pedro Moncayo', 'Pedro Vicente Maldonado', 'Puerto Quito', 'Rumiñahui', 'San Miguel de los Bancos'] },
    { code: 'EC-SE', name: 'Santa Elena', cities: ['Santa Elena', 'La Libertad', 'Salinas'] },
    { code: 'EC-SD', name: 'Santo Domingo de los Tsáchilas', cities: ['Santo Domingo', 'La Concordia'] },
    { code: 'EC-U', name: 'Sucumbíos', cities: ['Lago Agrio (Nueva Loja)', 'Cascales', 'Cuyabeno', 'Gonzalo Pizarro', 'Putumayo', 'Shushufindi', 'Sucumbíos'] },
    { code: 'EC-T', name: 'Tungurahua', cities: ['Ambato', 'Baños de Agua Santa', 'Cevallos', 'Mocha', 'Patate', 'Quero', 'San Pedro de Pelileo', 'Santiago de Píllaro', 'Tisaleo'] },
    { code: 'EC-Z', name: 'Zamora Chinchipe', cities: ['Zamora', 'Centinela del Cóndor', 'Chinchipe', 'El Pangui', 'Nangaritza', 'Palanda', 'Paquisha', 'Yacuambi', 'Yantzaza'] },
];

/** Cantones de una provincia por su código; vacío si el código no es de Ecuador. */
export function citiesOf(code: string): string[] {
    return ECUADOR_PROVINCES.find(province => province.code === code)?.cities ?? [];
}
