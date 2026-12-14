import type { Tour } from '../../shared/dashboard/guided-tour-model';

/**
 * ECOMM-196: recorridos guiados del dashboard del almacén. Cada paso resalta un elemento real: un enlace del menú, o un
 * bloque marcado con `data-tour` en su página (Mi almacén, la ficha del producto, Pagos y despacho y Recepción). Sin
 * dependencias del navegador: lo prueba test/guided-tours-ecomm196.test.cjs.
 */
const productDetail = (path: string) => /^\/products\/[^/]+$/.test(path);

export const WAREHOUSE_TOURS: Tour[] = [
    {
        id: 'panel',
        title: 'Conoce tu panel',
        steps: [
            {
                targets: ['[data-sidebar="sidebar"]', '[data-sidebar="trigger"]'],
                title: 'Tu menú',
                text: 'Desde aquí llegas a todo lo de tu taller. En el celular, el menú se abre con este botón.',
                side: 'right',
            },
            {
                nav: { href: '/my-warehouse', sections: ['Multivendedor'] },
                title: 'Mi almacén',
                text: 'Datos del negocio, dirección, contacto y cuentas para cobrar. Revísalos antes de vender.',
                side: 'right',
            },
            {
                nav: { href: '/products', sections: ['Catálogo', 'Catalog'] },
                title: 'Productos',
                text: 'Crea y edita tus zapatos: fotos, colores, precios y variantes por color y talla.',
                side: 'right',
            },
            {
                nav: { href: '/warehouse/receipts', sections: ['Bodega'] },
                title: 'Recepción y perchas',
                text: 'Registra los pares que llegan a bodega y ubícalos en perchas. La tienda solo vende los pares ubicados.',
                side: 'right',
            },
            {
                nav: { href: '/warehouse/dispatch', sections: ['Bodega'] },
                title: 'Pagos y despacho',
                text: 'Revisa los comprobantes de pago y despacha los pedidos aprobados.',
                side: 'right',
            },
            {
                nav: { href: '/etiquetas', sections: ['Etiquetas'] },
                title: 'Etiquetas',
                text: 'Diseña las plantillas de tus etiquetas con código QR. Las cajas para imprimir llegan desde Recepción y perchas.',
                side: 'right',
            },
            {
                targets: ['header button:has(svg.lucide-bell)'],
                title: 'Avisos',
                text: 'Aquí llegan las compras nuevas, los comprobantes por revisar y los mensajes del envío comunitario.',
                side: 'bottom',
            },
            {
                targets: ['[data-tour="welcome-guide"]'],
                title: 'Guía de inicio',
                text: 'Los pasos para dejar listo tu taller y cuántos llevas. Cada paso se marca solo cuando tu almacén tiene sus datos; el botón desaparece al completarlos.',
                side: 'bottom',
                optional: true,
            },
            {
                targets: ['[data-tour="tour-menu"]'],
                title: 'Recorridos',
                text: 'Vuelve a ver este recorrido, o el de la página en la que estás, cuando quieras. La guía de inicio también está aquí.',
                side: 'bottom',
            },
        ],
    },
    {
        id: 'mi-almacen',
        title: 'Mi almacén',
        route: '/my-warehouse',
        matches: path => path === '/my-warehouse',
        steps: [
            {
                targets: ['[data-tour="business-data"]'],
                title: 'Datos del negocio',
                text: 'Nombre, dirección, enlace de Google Maps y contacto. Es lo que ven los compradores en la página de tu taller. Tributación, administrador y cobros van en sus pestañas.',
                side: 'top',
            },
            {
                targets: ['[data-tour="payment-data"]'],
                title: 'Cobros',
                text: 'En esta pestaña eliges cómo te pagan y registras tus cuentas bancarias. La plataforma no vende sin una forma de pago.',
                side: 'bottom',
                optional: true,
            },
            {
                targets: ['button[form="my-warehouse-form"]'],
                title: 'Guardar',
                text: 'Los cambios se aplican al guardar. Si falta un dato, el formulario te lleva al campo.',
                side: 'bottom',
            },
        ],
    },
    {
        id: 'producto',
        title: 'Crear un producto',
        route: '/products/new',
        matches: productDetail,
        steps: [
            {
                targets: ['#field-name', 'input[name$=".name"]'],
                title: 'Nombre',
                text: 'El nombre con el que el comprador encuentra el zapato en la tienda.',
                side: 'bottom',
            },
            {
                targets: ['#product-code'],
                title: 'Código del modelo',
                text: 'Lo heredan el SKU y el código de barras de cada variante.',
                side: 'bottom',
            },
            {
                targets: ['[data-product-assets]'],
                title: 'Fotos',
                text: 'Hasta 4 fotos. La primera es la que se ve en el catálogo.',
                side: 'top',
                optional: true,
            },
            {
                targets: ['[data-product-classification]'],
                title: 'Clasificación',
                text: 'Género, tipo y estilo deciden en qué categorías y filtros de la tienda aparece.',
                side: 'left',
                optional: true,
            },
            {
                targets: ['[data-tour="color-palette"]'],
                title: 'Tu paleta de colores',
                text: 'Define aquí los colores que usa tu taller, con su tono. Los selectores de color buscan en esta paleta.',
                side: 'bottom',
            },
            {
                targets: ['[data-tour="add-combination"]'],
                title: 'Combinaciones de color',
                text: 'Cada combinación es un color que vendes, de uno a tres tonos. Hasta 20 por producto.',
                side: 'bottom',
                interactive: { instruction: 'Pulsa «Agregar color» para crear una.' },
            },
            {
                targets: ['[data-tour="combination-primary"]'],
                title: 'Color primario',
                text: 'Escribe para buscar en tu paleta. Al elegir un color se copia su tono. El secundario y el terciario son opcionales.',
                side: 'bottom',
                optional: true,
            },
            {
                targets: ['[data-tour="pricing-header"]'],
                title: 'Precio base y margen',
                text: 'El precio base es obligatorio. El margen se aplica sobre el total de cada configuración.',
                side: 'top',
            },
            {
                targets: ['[data-tour="pricing-tabs"]'],
                title: 'Ajustes de precio',
                text: 'En cada pestaña eliges los rangos de talla, capelladas y suelas del modelo y cuánto suma cada uno. Debajo ves los precios estimados.',
                side: 'top',
            },
            {
                title: 'Guardar y crear variantes',
                text: 'Guarda el producto con el botón de arriba. Después, en «Gestionar variantes», elige qué combinaciones manejas y escribe cuántos pares ingresan por talla: las variantes se crean al guardar.',
            },
        ],
    },
    {
        id: 'pagos-despacho',
        title: 'Pagos y despacho',
        route: '/warehouse/dispatch',
        matches: path => path === '/warehouse/dispatch',
        steps: [
            {
                targets: ['[data-tour="dispatch-review-tab"]'],
                title: 'Revisión de pagos',
                text: 'Los comprobantes llegan aquí en orden. Apruébalos o recházalos con el motivo; el comprador recibe el aviso.',
                side: 'bottom',
            },
            {
                targets: ['[data-order-filters]'],
                title: 'Buscar pedidos',
                text: 'Filtra por cliente, fecha o código de pedido.',
                side: 'bottom',
                optional: true,
            },
            {
                targets: ['[data-tour="dispatch-ship-tab"]'],
                title: 'Despacho',
                text: 'Con el pago aprobado, el pedido pasa aquí: escanea los pares, adjunta la guía y la factura, y despacha.',
                side: 'bottom',
                interactive: { instruction: 'Pulsa «Despacho» para verlo.' },
            },
            {
                title: 'Listo',
                text: 'Cuando llega una compra o un comprobante, un aviso te trae a esta página.',
            },
        ],
    },
    {
        id: 'recepcion',
        title: 'Recepción y perchas',
        route: '/warehouse/receipts',
        matches: path => path === '/warehouse/receipts',
        steps: [
            {
                targets: ['[data-tour="shelves"]'],
                title: 'Perchas y ubicaciones',
                text: 'Empieza creando tus perchas: eliges los niveles y las columnas y ves el diagrama. La tienda solo vende los pares ubicados en una percha activa.',
                side: 'bottom',
            },
            {
                targets: ['[data-tour="stock-movement"]'],
                title: 'Reponer o ajustar stock',
                text: 'Elige el producto y escribe en la tabla cuántos pares llegaron de cada color y talla. Quedan como una orden de ingreso: genera sus etiquetas y pégalas antes de ubicarlos.',
                side: 'bottom',
            },
            {
                targets: ['[data-tour="place-boxes"]'],
                title: 'Ubicar las cajas',
                text: 'Este botón abre el lector: escanea la percha, pulsa el lugar en el dibujo, escanea cada caja y guarda. Los pares que esperan percha aparecen abajo, por orden de ingreso: primero genera sus etiquetas.',
                side: 'bottom',
            },
            {
                targets: ['[data-tour="located-stock"]'],
                title: 'Existencias ubicadas',
                text: 'Abre la lista de lo que hay en cada percha y busca dónde está un par. Cada movimiento queda en el kardex.',
                side: 'bottom',
            },
        ],
    },
];

/** Recorrido que muestra cada paso de la guía de bienvenida con «Mostrarme cómo». */
export const WELCOME_STEP_TOURS: Record<string, string> = {
    '/my-warehouse': 'mi-almacen',
    '/products/new': 'producto',
    '/warehouse/receipts': 'recepcion',
};
