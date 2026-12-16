import { api, Button, Card, CardContent, CardHeader, CardTitle, type DashboardRouteDefinition, useChannel, useQuery, useQueryClient } from '@vendure/dashboard';
import { Fragment, type FormEvent, useState } from 'react';
import { CheckIcon, LockIcon, MinusIcon, Users } from 'lucide-react';
import { useActionToast } from '../../shared/dashboard/action-toast';
import { ConfirmDialog } from '../../shared/dashboard/confirm-dialog';
import { PasswordField } from '../../shared/dashboard/password-field';
import { roleCan, WAREHOUSE_CAPABILITIES, type WarehouseRoleCode } from '../warehouse-role-matrix';

type WarehouseRole = WarehouseRoleCode;
type User = { id: string; firstName: string; lastName: string; emailAddress: string; role: WarehouseRole; owner: boolean };
type Data = { warehouseUsers: { businessName: string; owner: User | null; users: User[] } };

const query = `query WarehouseUsers { warehouseUsers { businessName owner { id firstName lastName emailAddress role owner } users { id firstName lastName emailAddress role owner } } }`;
const saveMutation = `mutation SaveWarehouseUser($input: SaveWarehouseUserInput!) { saveWarehouseUser(input: $input) { id } }`;
const removeMutation = `mutation RemoveWarehouseUser($id: ID!) { removeWarehouseUser(id: $id) }`;
const inputClass = 'mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm';
const roles: { value: WarehouseRole; label: string; short: string; detail: string; avatar: string }[] = [
    { value: 'ADMINISTRADOR', label: 'Administrador', short: 'Admin.', detail: 'Gestiona catálogo, pedidos y usuarios del almacén.', avatar: 'bg-primary/15 text-primary' },
    { value: 'BODEGUERO', label: 'Bodeguero', short: 'Bodega', detail: 'Consulta catálogo y pedidos para recepción y preparación.', avatar: 'bg-amber-500/15 text-amber-800 dark:text-amber-200' },
    { value: 'DESPACHADOR', label: 'Despachador', short: 'Despacho', detail: 'Consulta pedidos y datos de entrega para despacho.', avatar: 'bg-sky-500/15 text-sky-800 dark:text-sky-200' },
];
const initials = (user: User) => `${user.firstName.trim()[0] ?? ''}${user.lastName.trim()[0] ?? ''}`.toUpperCase() || '?';
const people = (count: number) => count === 1 ? '1 persona' : `${count} personas`;

/**
 * ECOMM-230: lo que puede hacer cada perfil, del estilo «Members & Roles» de devl.dev pero de solo lectura: los
 * permisos son fijos y los aplica el servidor (`warehouse-role-matrix.ts`). Sin roles personalizados ni invitaciones.
 */
function RoleMatrix({ counts }: { counts: Record<WarehouseRole, number> }) {
    const groups = [...new Set(WAREHOUSE_CAPABILITIES.map(item => item.group))];
    return <section aria-labelledby="warehouse-role-matrix" className="space-y-3">
        <div>
            <h2 id="warehouse-role-matrix" className="text-lg font-semibold">Permisos por perfil</h2>
            <p className="text-sm text-muted-foreground">Los permisos de cada perfil son fijos. Para cambiar lo que puede hacer una persona, cambia su perfil.</p>
        </div>
        <div className="overflow-hidden rounded-xl border bg-card">
            <div className="overflow-x-auto [scrollbar-width:thin]" tabIndex={0} role="region" aria-label="Tabla de permisos por perfil, se desplaza de lado en pantallas angostas">
                <table className="w-full border-collapse text-sm" data-role-matrix>
                    <thead>
                        <tr className="border-b">
                            <th scope="col" className="sticky left-0 z-10 bg-card px-3 pt-3 pb-2.5 text-left align-bottom text-xs font-medium text-muted-foreground sm:px-4">Permiso</th>
                            {roles.map(role => <th key={role.value} scope="col" className="w-14 px-0.5 pt-3 pb-2.5 text-center align-bottom sm:w-24 sm:px-1">
                                <span className="flex items-center justify-center gap-1 text-xs font-medium">
                                    {role.value === 'ADMINISTRADOR' && <LockIcon className="size-3 text-muted-foreground" aria-hidden="true" />}
                                    {/* En el celular, una abreviatura visible; el lector de pantalla oye el nombre completo. */}
                                    <span aria-hidden="true" className="sm:hidden">{role.short}</span>
                                    <span className="sr-only sm:not-sr-only">{role.label}</span>
                                </span>
                                <span className="mt-0.5 block text-[11px] font-normal tabular-nums text-muted-foreground">{people(counts[role.value])}</span>
                            </th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {groups.map(group => <Fragment key={group}>
                            <tr className="border-b">
                                <th scope="colgroup" colSpan={roles.length + 1} className="sticky left-0 bg-card px-3 pt-3.5 pb-1 text-left text-xs font-medium text-muted-foreground sm:px-4">{group}</th>
                            </tr>
                            {WAREHOUSE_CAPABILITIES.filter(item => item.group === group).map(item => <tr key={item.id} className="border-b last:border-b-0" data-capability={item.id}>
                                <th scope="row" className="sticky left-0 z-10 bg-card py-2 ps-3 pe-2 text-left font-normal leading-snug sm:ps-4">
                                    <span className="block">{item.label}</span>
                                    <span className="block text-xs text-muted-foreground">{item.detail}</span>
                                </th>
                                {roles.map(role => {
                                    const allowed = roleCan(role.value, item);
                                    return <td key={role.value} className="text-center" data-allowed={allowed}>
                                        <span className={`inline-flex size-6 items-center justify-center rounded-md ${allowed ? 'bg-primary text-primary-foreground' : 'border text-muted-foreground'}`}>
                                            {allowed ? <CheckIcon className="size-3.5" aria-hidden="true" /> : <MinusIcon className="size-3.5" aria-hidden="true" />}
                                        </span>
                                        <span className="sr-only">{allowed ? 'Sí' : 'No'}</span>
                                    </td>;
                                })}
                            </tr>)}
                        </Fragment>)}
                    </tbody>
                </table>
            </div>
        </div>
    </section>;
}

function WarehouseUsersPage() {
    const { activeChannel } = useChannel();
    const client = useQueryClient();
    const key = ['warehouse-users', activeChannel?.id];
    const { data, error, isLoading } = useQuery({ queryKey: key, queryFn: () => api.query<Data>(query) });
    const [editing, setEditing] = useState<User | null>(null);
    const [adding, setAdding] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState('');
    const [failure, setFailure] = useState('');
    const [userToDeactivate, setUserToDeactivate] = useState<User | null>(null);
    useActionToast(message, setMessage, 'success');
    useActionToast(failure, setFailure, 'error');

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const value = (name: string) => String(form.get(name) || '').trim();
        const password = value('password');
        if (!editing && password.length < 8) { setFailure('La contraseña debe tener al menos 8 caracteres.'); return; }
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(saveMutation, { input: {
                ...(editing ? { id: editing.id } : {}),
                firstName: value('firstName'), lastName: value('lastName'), emailAddress: value('emailAddress'),
                role: value('role'), ...(password ? { password } : {}),
            } });
            await client.invalidateQueries({ queryKey: key });
            setEditing(null); setAdding(false);
            setMessage('Usuario guardado.');
        } catch (cause) {
            const error = cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '') : '';
            setFailure(/email-address-already|email.*exists|correo.*registrado/i.test(error) ? 'El correo ya está registrado. Usa otro para este usuario.' : error || 'No se pudo guardar el usuario.');
        } finally { setBusy(false); }
    }

    async function remove(user: User) {
        setBusy(true); setMessage(''); setFailure('');
        try {
            await api.mutate(removeMutation, { id: user.id });
            await client.invalidateQueries({ queryKey: key });
            setMessage('Acceso desactivado.');
        } catch (cause) {
            setFailure(cause instanceof Error ? cause.message.replace(/^GraphQL Request Error:\s*/i, '') : 'No se pudo desactivar el usuario.');
        } finally { setBusy(false); }
    }

    const staff = data ? [...(data.warehouseUsers.owner ? [data.warehouseUsers.owner] : []), ...data.warehouseUsers.users] : [];
    const counts = Object.fromEntries(roles.map(role => [role.value, staff.filter(user => user.role === role.value).length])) as Record<WarehouseRole, number>;

    return <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Usuarios del almacén</h1><p className="text-sm text-muted-foreground">{data?.warehouseUsers.businessName || 'Cuentas de gestión del canal activo'}</p></div><Button disabled={busy} onClick={() => { setEditing(null); setAdding(true); setMessage(''); setFailure(''); }}>Agregar usuario</Button></div>
        {isLoading && <p>Cargando usuarios…</p>}
        {error && <p role="alert" className="text-destructive">No se pudieron cargar los usuarios. Selecciona el canal de tu almacén.</p>}
        {(adding || editing) && <Card><CardHeader><CardTitle>{editing ? 'Editar usuario' : 'Agregar usuario'}</CardTitle></CardHeader><CardContent>
            <form key={editing?.id || 'new'} onSubmit={event => void save(event)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Nombre<input name="firstName" className={inputClass} defaultValue={editing?.firstName} required minLength={2} /></label><label className="text-sm">Apellido<input name="lastName" className={inputClass} defaultValue={editing?.lastName} required minLength={2} /></label></div>
                <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm">Correo<input name="emailAddress" type="email" className={inputClass} defaultValue={editing?.emailAddress} required /></label><div className="text-sm"><label htmlFor="warehouse-user-password">{editing ? 'Nueva contraseña (opcional)' : 'Contraseña'}</label><PasswordField id="warehouse-user-password" name="password" autoComplete="new-password" className="text-sm" required={!editing} minLength={8} /></div></div>
                <label className="block text-sm">Perfil<select name="role" className={inputClass} defaultValue={editing?.role || 'BODEGUERO'}>{roles.map(role => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>
                <p className="text-xs text-muted-foreground">Los permisos se limitan al canal de este almacén. Los perfiles operativos tienen acceso de consulta; sus acciones específicas de inventario y despacho requieren controles propios.</p>
                <div className="flex gap-2"><Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar usuario'}</Button><Button type="button" variant="outline" disabled={busy} onClick={() => { setAdding(false); setEditing(null); }}>Cancelar</Button></div>
            </form>
        </CardContent></Card>}
        {data && <section aria-labelledby="warehouse-members" className="space-y-3">
            <div>
                <h2 id="warehouse-members" className="text-lg font-semibold">Personal con acceso</h2>
                <p className="text-sm text-muted-foreground">{people(staff.length)} en {data.warehouseUsers.businessName || 'este almacén'}.</p>
            </div>
            <div className="overflow-hidden rounded-xl border bg-card">
                <div className="hidden grid-cols-[minmax(0,1fr)_9rem_12rem] items-center gap-4 border-b px-4 py-2.5 text-xs font-medium text-muted-foreground sm:grid">
                    <span>Nombre</span><span>Perfil</span><span className="sr-only">Acciones</span>
                </div>
                <ul>{staff.map(user => {
                    const role = roles.find(item => item.value === user.role);
                    return <li key={user.id} className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-4 gap-y-2 border-b px-4 py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_9rem_12rem]" data-warehouse-user={user.id}>
                        <div className="flex min-w-0 items-center gap-3">
                            <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${role?.avatar ?? 'bg-muted'}`}>{initials(user)}</span>
                            <div className="min-w-0">
                                <p className="truncate font-medium">{user.firstName} {user.lastName}</p>
                                <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{user.emailAddress}</p>
                            </div>
                        </div>
                        <p className="flex items-center gap-1.5 ps-12 text-sm sm:ps-0">
                            {role?.label}
                            {user.owner && <><LockIcon className="size-3 text-muted-foreground" aria-hidden="true" /><span className="text-xs text-muted-foreground">Titular</span></>}
                        </p>
                        {user.owner
                            ? <p className="ps-12 text-xs text-muted-foreground sm:ps-0 sm:text-right">La cuenta titular no se edita aquí.</p>
                            : <div className="flex flex-wrap gap-2 ps-12 sm:justify-end sm:ps-0"><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => { setAdding(false); setEditing(user); setMessage(''); setFailure(''); }}>Editar</Button><Button type="button" variant="destructive" size="sm" className="dark:text-red-200" disabled={busy} onClick={() => setUserToDeactivate(user)}>Desactivar</Button></div>}
                    </li>;
                })}</ul>
            </div>
        </section>}
        {data && <RoleMatrix counts={counts} />}
        <ConfirmDialog
            open={Boolean(userToDeactivate)}
            onOpenChange={open => { if (!open) setUserToDeactivate(null); }}
            title="Desactivar acceso"
            description={userToDeactivate ? `¿Desactivar el acceso de ${userToDeactivate.firstName} ${userToDeactivate.lastName}?` : ''}
            confirmLabel={busy ? 'Desactivando…' : 'Desactivar'}
            variant="destructive"
            busy={busy}
            onConfirm={async () => {
                if (!userToDeactivate) return;
                const target = userToDeactivate;
                await remove(target);
                setUserToDeactivate(null);
            }}
        />
    </div>;
}

export const warehouseUsersRoute: DashboardRouteDefinition = {
    path: '/warehouse-users',
    navMenuItem: { sectionId: 'multivendor', id: 'warehouse-users', title: 'Usuarios del almacén', icon: Users, requiresPermission: 'UpdateSeller' },
    loader: () => ({ breadcrumb: 'Usuarios del almacén' }),
    component: WarehouseUsersPage,
};
