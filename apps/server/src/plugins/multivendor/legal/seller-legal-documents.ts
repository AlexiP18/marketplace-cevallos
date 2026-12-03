import { createHash } from 'node:crypto';

/**
 * ECOMM-134: textos legales del registro de talleres. El servidor es la fuente: la tienda los pide a la Shop API y el
 * registro guarda, por cada aceptación, el código, la versión y la huella (SHA-256) del texto aceptado.
 *
 * Cambiar un texto exige subir su `version`: la huella cambia y las aceptaciones anteriores siguen apuntando a la
 * versión que se aceptó. Antes de publicarlos, la Procuraduría Síndica del GAD debe revisarlos.
 */
export type LegalBlock =
    | { type: 'heading'; text: string }
    | { type: 'paragraph'; text: string }
    | { type: 'list'; ordered: boolean; items: string[] }
    | { type: 'link'; text: string; href: string };

export type LegalDocumentCode = 'SELLER_TERMS' | 'SELLER_DATA_CONSENT' | 'SELLER_DATA_AGREEMENT' | 'PERSONAL_DATA_POLICY';

export interface LegalDocument {
    code: LegalDocumentCode;
    version: string;
    title: string;
    /** Texto de la casilla de aceptación; vacío en documentos que solo se consultan. */
    acceptLabel: string;
    /** Cada página es un grupo de bloques; el acuerdo de uso se muestra paginado. */
    pages: LegalBlock[][];
    /** Documentos que este incorpora por referencia: su huella forma parte de la de este. */
    references?: LegalDocumentCode[];
}

/** ECOMM-183: sin «en adelante»; la sigla entre paréntesis basta para usarla después. */
const RESPONSIBLE = 'el Gobierno Autónomo Descentralizado Municipal del Cantón Cevallos (GAD Municipal de Cevallos)';
const RIGHTS = 'acceso, rectificación y actualización, eliminación, oposición, portabilidad y suspensión del tratamiento, y a no ser objeto de decisiones basadas únicamente en valoraciones automatizadas';
const CHANNELS = 'a través de «Ayuda y soporte» del marketplace o de los canales oficiales del GAD Municipal de Cevallos';

export const PERSONAL_DATA_POLICY: LegalDocument = {
    code: 'PERSONAL_DATA_POLICY',
    version: '2',
    title: 'Política de tratamiento de datos personales',
    acceptLabel: '',
    pages: [[
        { type: 'paragraph', text: `Esta política explica cómo ${RESPONSIBLE} trata los datos personales de quienes usan el marketplace CalzArte (GAD Cevallos HUB): compradores, talleres y su personal. Se dicta conforme a la Ley Orgánica de Protección de Datos Personales (LOPDP) y su Reglamento General.` },
        { type: 'heading', text: '1. Responsable del tratamiento' },
        { type: 'paragraph', text: 'El responsable es el GAD Municipal de Cevallos, que administra el marketplace CalzArte, con domicilio en el cantón Cevallos, provincia de Tungurahua, Ecuador.' },
        { type: 'heading', text: '2. Datos que se tratan' },
        { type: 'list', ordered: false, items: [
            'Compradores: nombres y apellidos, correo electrónico, teléfono, direcciones de envío, cédula o RUC cuando se requiere para facturar o para el catálogo mayorista, pedidos, comprobantes de pago, reseñas y mensajes de soporte.',
            'Talleres y su personal: datos de identificación y contacto del propietario o administrador, datos del taller (nombre comercial, dirección, teléfonos, redes sociales y logo), datos tributarios (RUC y régimen del SRI), cuentas bancarias y billeteras digitales para cobrar, y datos del personal que usa el panel.',
            'Credenciales: las contraseñas se guardan cifradas con una función de un solo sentido; nadie puede leerlas.',
            'Uso del sitio: cookies técnicas necesarias para la sesión, el carrito y la preferencia de idioma, y registros técnicos de seguridad, como la dirección IP.',
            'Evidencia del consentimiento: fecha y hora, dirección IP, navegador, versión del documento aceptado y su huella digital.',
        ] },
        { type: 'heading', text: '3. Fines del tratamiento' },
        { type: 'list', ordered: false, items: [
            'Crear y administrar las cuentas de compradores, talleres y personal.',
            'Procesar pedidos, reservas y pagos, y entregar al taller vendedor los datos necesarios para despachar cada pedido.',
            'Verificar y aprobar el registro de talleres, publicar sus tiendas y mostrar sus datos de cobro a quienes reservan un pedido.',
            'Enviar avisos sobre la cuenta, los pedidos, los pagos y la seguridad.',
            'Atender solicitudes de soporte, reclamos y el ejercicio de derechos.',
            'Proteger el marketplace frente a accesos no autorizados y usos indebidos.',
            'Elaborar estadísticas agregadas sobre la actividad económica del cantón para la planificación y el fomento productivo.',
        ] },
        { type: 'heading', text: '4. Base legal' },
        { type: 'paragraph', text: 'Conforme al artículo 7 de la LOPDP, el tratamiento se sustenta, según el caso, en el consentimiento del titular (artículo 8), en la ejecución de la compraventa o de la relación con el marketplace solicitada por el titular, en el cumplimiento de obligaciones legales y en las competencias de fomento productivo local del GAD Municipal de Cevallos.' },
        { type: 'heading', text: '5. Destinatarios' },
        { type: 'list', ordered: false, items: [
            'El taller vendedor recibe del comprador el nombre, la dirección, el teléfono y el correo, solo para entregar y atender el pedido.',
            'Los compradores ven los datos públicos de cada taller y, al reservar un pedido, sus datos de cobro.',
            'El personal autorizado del GAD Municipal de Cevallos que administra el marketplace.',
            'Proveedores de servicios tecnológicos que actúan como encargados del tratamiento: alojamiento en la nube, envío de correos y, cuando el taller lo habilita, PayPal.',
            'Autoridades competentes, cuando lo exija la ley o una orden judicial.',
        ] },
        { type: 'paragraph', text: 'Los datos no se venden ni se ceden a terceros con fines comerciales.' },
        { type: 'heading', text: '6. Transferencia internacional' },
        { type: 'paragraph', text: 'Los servidores del marketplace pueden estar ubicados fuera del Ecuador; actualmente se encuentran en los Estados Unidos de América. Estas transferencias se realizan con proveedores que ofrecen garantías adecuadas de protección, conforme a la LOPDP.' },
        { type: 'heading', text: '7. Conservación' },
        { type: 'paragraph', text: 'Los datos se conservan mientras la cuenta esté vigente y, después, solo el tiempo necesario para cumplir obligaciones legales, tributarias o de control y para atender reclamos; luego se eliminan o se anonimizan. La evidencia del consentimiento se conserva mientras se traten los datos y durante el plazo en que pueda ser exigida.' },
        { type: 'heading', text: '8. Seguridad' },
        { type: 'paragraph', text: 'El marketplace aplica medidas técnicas y organizativas: conexiones cifradas, contraseñas cifradas, acceso de cada taller solo a sus propios datos, límite de intentos de inicio de sesión y cierre de sesiones al suspender una cuenta.' },
        { type: 'heading', text: '9. Derechos del titular' },
        { type: 'paragraph', text: `Puedes ejercer tus derechos de información, ${RIGHTS}, ${CHANNELS}. La solicitud debe permitir identificarte y se atenderá dentro de los plazos de la LOPDP. Si consideras que tus derechos no fueron atendidos, puedes acudir a la Superintendencia de Protección de Datos Personales.` },
        { type: 'heading', text: '10. Consentimiento' },
        { type: 'paragraph', text: 'Cuando el tratamiento se basa en el consentimiento, puedes retirarlo en cualquier momento, sin efecto retroactivo. El sistema registra cada aceptación con su fecha, su origen y la huella del texto aceptado.' },
        { type: 'heading', text: '11. Cambios a esta política' },
        { type: 'paragraph', text: 'El GAD Municipal de Cevallos puede actualizar esta política; cada versión indica su número. Cuando un cambio afecte a un consentimiento ya otorgado, se pedirá una nueva aceptación.' },
    ]],
};

export const SELLER_TERMS: LegalDocument = {
    code: 'SELLER_TERMS',
    version: '2',
    title: 'Términos y condiciones',
    acceptLabel: 'He leído y acepto los términos y condiciones.',
    pages: [[
        { type: 'paragraph', text: `Estos términos regulan el registro y el uso del marketplace CalzArte, administrado por ${RESPONSIBLE}, por parte de fabricantes, talleres y locales de calzado y afines (en adelante, «el taller»). Al registrarse, quien completa este formulario declara:` },
        { type: 'list', ordered: true, items: [
            'Que el taller que registra está ubicado y opera en el cantón Cevallos, provincia de Tungurahua. Por ahora, el registro de talleres en CalzArte es privado y está reservado a fabricantes y locales de este cantón.',
            'Que es propietario del taller o su representante autorizado, mayor de edad y con capacidad legal para obligarse en su nombre.',
            'Que conoce y acepta estos términos y condiciones, y que se compromete a cumplir las normas y procedimientos del marketplace para proteger la confidencialidad y la seguridad de la información.',
            'Que asume la responsabilidad sobre la veracidad, vigencia y coherencia de la información registrada: RUC y datos tributarios, contactos, dirección, cuentas bancarias y billeteras digitales. El GAD Municipal de Cevallos puede verificarla con fuentes públicas, como el Servicio de Rentas Internas (SRI), y pedir documentos de respaldo.',
            'Que el registro no otorga acceso inmediato: la cuenta queda pendiente hasta que el administrador del marketplace la revise y la apruebe. La solicitud puede rechazarse, con la indicación del motivo, si no cumple los requisitos.',
            'Que el uso y la custodia de su usuario y contraseña, y de los de su personal, son de su exclusiva responsabilidad, y que avisará de inmediato si detecta un acceso no autorizado.',
            'Que conoce qué datos del taller se publican: nombre comercial, logo, dirección, teléfono, correo (salvo que decida ocultarlo), redes sociales, productos, precios y existencias. Los datos de sus cuentas bancarias y billeteras se muestran solo a los compradores que reservan un pedido de su taller, para que puedan pagarle.',
            'Que el taller es el vendedor de sus productos: responde por su calidad, descripción, precio, existencias, despacho y facturación según la normativa tributaria, y por la atención de garantías y devoluciones conforme a la Ley Orgánica de Defensa del Consumidor. El GAD Municipal de Cevallos facilita la plataforma, no es parte de la compraventa y no recibe los pagos, que se hacen directamente al taller.',
            'Que revisará los comprobantes de pago y despachará los pedidos dentro de los plazos que muestra el sistema, y que mantendrá actualizados sus precios y existencias.',
            'Que usará los datos personales de los compradores (nombre, dirección, teléfono y correo) únicamente para entregar y atender sus pedidos, que los guardará de forma confidencial y que no los usará para otros fines ni los compartirá con terceros, conforme a la Ley Orgánica de Protección de Datos Personales.',
            'Que no publicará productos ilícitos, falsificados o que infrinjan derechos de propiedad intelectual, ni información falsa o engañosa, y que no intentará acceder a datos de otros talleres o compradores ni afectar el funcionamiento o la seguridad del sistema.',
            'Que el incumplimiento de estos términos o el uso de información falsa puede ocasionar la restricción, suspensión o cancelación de la cuenta del taller, sin perjuicio de las acciones administrativas, civiles o penales que correspondan.',
            'Que el GAD Municipal de Cevallos puede actualizar estos términos. Los cambios se informarán en la plataforma y, cuando sea necesario, se pedirá una nueva aceptación.',
            'Que estos términos se rigen por la legislación de la República del Ecuador.',
        ] },
    ]],
};

export const SELLER_DATA_CONSENT: LegalDocument = {
    code: 'SELLER_DATA_CONSENT',
    version: '2',
    title: 'Tratamiento de datos personales y consentimiento',
    acceptLabel: 'He leído y acepto el tratamiento de mis datos.',
    references: ['PERSONAL_DATA_POLICY'],
    pages: [[
        { type: 'paragraph', text: 'El GAD Municipal del Cantón Cevallos tratará los datos personales que proporciones en este formulario con la finalidad de gestionar el registro, la verificación, la aprobación y la operación de tu taller en el marketplace CalzArte: publicar tu tienda, mostrar tus medios de cobro a quienes te compran, avisarte de pedidos y pagos, y elaborar estadísticas del marketplace. El tratamiento se realiza con tu consentimiento, conforme al artículo 8 de la Ley Orgánica de Protección de Datos Personales (LOPDP).' },
        { type: 'paragraph', text: `Podrás ejercer tus derechos de información, ${RIGHTS}, ${CHANNELS}. Retirar tu consentimiento implica la baja de tu cuenta de taller.` },
        { type: 'paragraph', text: 'Para conocer el detalle de los datos, los fines, la base legal, los destinatarios y el tiempo de conservación, consulta la Política de tratamiento de datos personales.' },
        { type: 'link', text: 'Política de tratamiento de datos personales', href: '/tratamiento-de-datos' },
    ]],
};

export const SELLER_DATA_AGREEMENT: LegalDocument = {
    code: 'SELLER_DATA_AGREEMENT',
    version: '2',
    title: 'Acuerdo de uso de datos personales',
    acceptLabel: 'Acepto el acuerdo de uso de datos.',
    pages: [
        [
            { type: 'paragraph', text: `${RESPONSIBLE[0].toUpperCase()}${RESPONSIBLE.slice(1)} pone en tu conocimiento las condiciones de uso, los fines y el almacenamiento de los datos personales que proporcionas al registrar tu taller en el marketplace CalzArte.` },
            { type: 'heading', text: 'Autorización para el almacenamiento y uso de la información personal registrada en el marketplace CalzArte' },
            { type: 'paragraph', text: 'En cumplimiento de la Ley Orgánica de Protección de Datos Personales (LOPDP), en su artículo 12, respecto del derecho a la información de los titulares, se informa lo siguiente:' },
            { type: 'heading', text: '1. Responsable del tratamiento' },
            { type: 'paragraph', text: 'El GAD Municipal de Cevallos, que administra el marketplace CalzArte (GAD Cevallos HUB), con domicilio en el cantón Cevallos, provincia de Tungurahua, Ecuador.' },
            { type: 'heading', text: '2. Datos personales que se tratan' },
            { type: 'list', ordered: false, items: [
                'Identificación y contacto del propietario o administrador: nombres, apellidos, correo electrónico y teléfono celular.',
                'Datos del taller: nombre comercial, identificador de la tienda, dirección, teléfonos, WhatsApp, redes sociales y logo.',
                'Datos tributarios: RUC, régimen del SRI, obligación de llevar contabilidad y calificación artesanal.',
                'Datos financieros: institución, tipo y número de cuenta, nombre y cédula o RUC del titular, y billeteras digitales.',
                'Credenciales de acceso: la contraseña se guarda cifrada con una función de un solo sentido; nadie, ni el GAD, puede leerla.',
                'Evidencia del consentimiento: fecha y hora, dirección IP, navegador, versión de los documentos aceptados y su huella digital.',
            ] },
        ],
        [
            { type: 'heading', text: '3. Fines del tratamiento' },
            { type: 'paragraph', text: 'Los datos se tratarán únicamente para:' },
            { type: 'list', ordered: true, items: [
                'Verificar la identidad del solicitante, que el taller opera en el cantón Cevallos y sus datos tributarios, y decidir la aprobación del registro.',
                'Crear y administrar la cuenta del taller y de su personal en el panel del marketplace.',
                'Publicar la tienda del taller y sus productos.',
                'Mostrar los datos de cobro del taller a los compradores que reservan un pedido, para que le paguen directamente.',
                'Enviar avisos sobre la solicitud, los pedidos, los pagos y la seguridad de la cuenta.',
                'Elaborar estadísticas e informes agregados sobre la actividad económica del cantón, para la planificación y el fomento productivo del GAD Municipal de Cevallos.',
                'Cumplir obligaciones legales y atender requerimientos de autoridades competentes.',
            ] },
            { type: 'heading', text: '4. Base legal del tratamiento' },
            { type: 'paragraph', text: 'El artículo 7 de la LOPDP establece las condiciones del tratamiento legítimo de datos personales. Este tratamiento se sustenta en:' },
            { type: 'list', ordered: false, items: [
                'El consentimiento del titular, otorgado al aceptar este acuerdo (artículos 7 y 8 de la LOPDP).',
                'La ejecución de la relación entre el taller y el marketplace, solicitada por el propio titular.',
                'El cumplimiento de obligaciones legales y las competencias de fomento de las actividades productivas locales de los gobiernos autónomos descentralizados municipales.',
            ] },
        ],
        [
            { type: 'heading', text: '5. Destinatarios y encargados' },
            { type: 'paragraph', text: 'Los datos podrán ser conocidos por:' },
            { type: 'list', ordered: false, items: [
                'Los compradores del marketplace, en lo que se publica del taller y, cuando reservan un pedido, sus datos de cobro.',
                'El personal autorizado del GAD Municipal de Cevallos que administra el marketplace.',
                'Proveedores de servicios tecnológicos que actúan como encargados del tratamiento (alojamiento en la nube, envío de correos y, si el taller lo habilita, PayPal), obligados a proteger los datos y a usarlos solo para ese servicio.',
                'Autoridades competentes, cuando lo exija la ley o una orden judicial.',
            ] },
            { type: 'paragraph', text: 'Los datos no se venden ni se ceden a terceros con fines comerciales.' },
            { type: 'heading', text: '6. Transferencia internacional' },
            { type: 'paragraph', text: 'Los servidores del marketplace pueden estar ubicados fuera del Ecuador; actualmente se encuentran en los Estados Unidos de América. Estas transferencias se realizan con proveedores que ofrecen garantías adecuadas de protección, conforme a la LOPDP.' },
            { type: 'heading', text: '7. Medidas de seguridad' },
            { type: 'paragraph', text: 'El marketplace aplica medidas técnicas y organizativas para proteger los datos: conexiones cifradas, contraseñas cifradas, acceso de cada taller solo a sus propios datos, límite de intentos de inicio de sesión y cierre de sesiones al suspender una cuenta.' },
        ],
        [
            { type: 'heading', text: '8. Tiempo de conservación' },
            { type: 'paragraph', text: 'Los datos se conservarán mientras la cuenta del taller esté vigente. Tras su baja o el rechazo de la solicitud, se conservarán solo el tiempo necesario para cumplir obligaciones legales, tributarias o de control y para atender reclamos; luego se eliminarán o se anonimizarán. La evidencia del consentimiento se conserva mientras se traten los datos y durante el plazo en que pueda ser exigida.' },
            { type: 'heading', text: '9. Derechos del titular' },
            { type: 'paragraph', text: `Puedes ejercer tus derechos de ${RIGHTS}, ${CHANNELS}. Si consideras que tus derechos no fueron atendidos, puedes acudir a la Superintendencia de Protección de Datos Personales.` },
            { type: 'heading', text: '10. Revocatoria del consentimiento' },
            { type: 'paragraph', text: 'Puedes retirar tu consentimiento en cualquier momento, sin efecto retroactivo. Como los datos son necesarios para operar el taller en el marketplace, retirarlo implica la baja de la cuenta, sin perjuicio de los pedidos en curso y de la conservación que exija la ley.' },
            { type: 'heading', text: '11. Consecuencias de no entregar los datos' },
            { type: 'paragraph', text: 'Los datos solicitados son necesarios para registrar el taller. Si no los entregas o no aceptas este acuerdo, el registro no se completa y los datos ingresados en el formulario se borran.' },
            { type: 'heading', text: '12. Registro del consentimiento' },
            { type: 'paragraph', text: 'Al marcar cada casilla de aceptación, el sistema registra la fecha y la hora, la dirección IP, el navegador, la versión de cada documento aceptado y una huella digital (SHA-256) que permite comprobar qué texto se aceptó.' },
        ],
    ],
};

export const LEGAL_DOCUMENTS: Record<LegalDocumentCode, LegalDocument> = {
    PERSONAL_DATA_POLICY, SELLER_TERMS, SELLER_DATA_CONSENT, SELLER_DATA_AGREEMENT,
};

/** Documentos que el taller debe aceptar, en el orden en que se muestran al completar el registro. */
export const SELLER_REGISTRATION_CONSENTS: LegalDocumentCode[] = ['SELLER_TERMS', 'SELLER_DATA_CONSENT', 'SELLER_DATA_AGREEMENT'];

const sha256 = (value: string) => createHash('sha256').update(value, 'utf8').digest('hex');

/** Huella del texto: código, versión, título, casilla, páginas y huellas de los documentos que incorpora. */
export function legalDocumentHash(document: LegalDocument): string {
    const references = (document.references ?? []).map(code => [code, legalDocumentHash(LEGAL_DOCUMENTS[code])]);
    return sha256(JSON.stringify([document.code, document.version, document.title, document.acceptLabel, document.pages, references]));
}

/**
 * Huella de una aceptación: une la huella del documento con quién, cuándo y desde dónde aceptó. Recalcularla con los
 * datos guardados demuestra que el registro no se alteró.
 */
export function consentEvidenceHash(evidence: { documentHash: string; subjectEmail: string; subjectRuc: string; acceptedAt: Date; clientAcceptedAt: Date | null; ipAddress: string | null; userAgent: string | null }): string {
    return sha256([
        evidence.documentHash, evidence.subjectEmail, evidence.subjectRuc, evidence.acceptedAt.toISOString(),
        evidence.clientAcceptedAt?.toISOString() ?? '', evidence.ipAddress ?? '', evidence.userAgent ?? '',
    ].join('|'));
}
