import {
    AdditionalColumns,
    DashboardRouteDefinition,
    ListPage,
    DetailPageButton,
    Badge,
    ActionBarItem,
    Button,
} from '@vendure/dashboard';
import { graphql } from '@/gql';
import { Link } from '@tanstack/react-router';
import { Clock, Plus } from 'lucide-react';
import './seller-profile-list.css';

const sellerProfileListDocument = graphql(`
    query SellerProfileList($options: SellerProfileListOptions) {
        sellerProfiles(options: $options) {
            items {
                id
                createdAt
                updatedAt
                businessName
                slug
                adminEmail
                adminFirstName
                adminLastName
                ruc
                status
            }
            totalItems
        }
    }
`);

function StatusBadge({ status }: { status: string }) {
    const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline' | 'warning'> = {
        ACTIVE: 'default',
        PENDING_APPROVAL: 'warning',
        REJECTED: 'destructive',
        SUSPENDED: 'outline',
        BLOCKED: 'destructive',
    };
    const labels: Record<string, string> = {
        ACTIVE: 'Activo',
        PENDING_APPROVAL: 'Pendiente de aprobación',
        REJECTED: 'Rechazado',
        SUSPENDED: 'Suspendido',
        BLOCKED: 'Bloqueado (3 strikes)',
    };
    // ECOMM-183: la fila de un taller pendiente se resalta en la tabla (seller-profile-list.css, por `data-seller-status`).
    return <Badge variant={variants[status] ?? 'secondary'} data-seller-status={status}>
        {status === 'PENDING_APPROVAL' && <Clock className="size-3" aria-hidden="true" />}{labels[status] ?? status}
    </Badge>;
}

const additionalColumns: AdditionalColumns<typeof sellerProfileListDocument> = {
    adminName: {
        header: 'Administrador',
        cell: ({ row }) => (
            <span>{row.original.adminFirstName} {row.original.adminLastName}</span>
        ),
    },
};

export const sellerProfileList: DashboardRouteDefinition = {
    path: '/seller-profiles',
    navMenuItem: {
        sectionId: 'multivendor',
        id: 'seller-profiles',
        title: 'Vendedores',
    },
    loader: () => ({
        breadcrumb: 'Vendedores',
    }),
    component: route => (
        <ListPage
            pageId="seller-profile-list"
            title="Vendedores / Almacenistas"
            listQuery={sellerProfileListDocument}
            route={route}
            onSearchTermChange={term => ({
                businessName: { contains: term },
            })}
            customizeColumns={{
                businessName: {
                    header: 'Nombre del Negocio',
                    cell: ({ row }) => (
                        <DetailPageButton
                            id={row.original.id}
                            label={row.original.businessName}
                        />
                    ),
                },
                slug: {
                    header: 'Slug',
                },
                adminEmail: {
                    header: 'Email',
                },
                ruc: {
                    header: 'RUC',
                },
                status: {
                    header: 'Estado',
                    cell: ({ row }) => <StatusBadge status={row.original.status} />,
                },
            }}
            additionalColumns={additionalColumns}
            defaultColumnOrder={['businessName', 'adminName', 'adminEmail', 'ruc', 'status', 'createdAt']}
            defaultVisibility={{
                businessName: true,
                slug: false,
                adminEmail: true,
                ruc: true,
                status: true,
                createdAt: true,
            }}
            facetedFilters={{
                status: {
                    title: 'Estado',
                    options: [
                        { label: 'Pendiente', value: 'PENDING_APPROVAL' },
                        { label: 'Activo', value: 'ACTIVE' },
                        { label: 'Rechazado', value: 'REJECTED' },
                        { label: 'Suspendido', value: 'SUSPENDED' },
                        { label: 'Bloqueado (3 strikes)', value: 'BLOCKED' },
                    ],
                },
            }}
        >
            <ActionBarItem itemId="create-seller" requiresPermission={['SuperAdmin']}>
                <Button render={<Link to="/seller-profiles/new" />}>
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Agregar vendedor / almacenista</span><span className="sm:hidden">Agregar almacén</span>
                </Button>
            </ActionBarItem>
        </ListPage>
    ),
};
