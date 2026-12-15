import { useEffect, useMemo, useState } from 'react';
import {
    Bell,
    CircleAlert,
    FileClock,
    Pencil,
    Save,
    ShieldCheck,
    UserRound,
    X,
} from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/Button';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Input } from '@/components/ui/FormControls';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setCurrentUser } from '@/store/slices/auth-slice';
import { pushToast } from '@/store/slices/ui-slice';
import type { In_AuthProfile } from '@/types/api-type';
import { authApi } from '../api/auth-api';
import { SchemaValidateAuth, type FormPayloadAuth } from '../schemas/auth-schema';

type SettingsSection = 'profile' | 'role-permission' | 'notification' | 'log-activities';

interface ActivityLogEntry {
    id: string;
    activity: string;
    details: string;
    timestamp: string;
}

interface ScopedPermission {
    id: string;
    name: string;
    module: string;
    scope: string;
    resource: string;
}

const SETTINGS_SECTIONS: Array<{
    id: SettingsSection;
    label: string;
    icon: typeof UserRound;
}> = [
    { id: 'profile', label: 'Profile', icon: UserRound },
    { id: 'role-permission', label: 'Role Permission', icon: ShieldCheck },
    { id: 'notification', label: 'Notification', icon: Bell },
    { id: 'log-activities', label: 'Log Activities', icon: FileClock },
];

const EMPTY_ACTIVITIES: ActivityLogEntry[] = [];

const ACTIVITY_COLUMNS: DataTableColumn<ActivityLogEntry>[] = [
    {
        key: 'activity',
        header: 'Activity',
        render: (row) => row.activity,
    },
    {
        key: 'details',
        header: 'Details',
        render: (row) => row.details,
    },
    {
        key: 'timestamp',
        header: 'Date',
        render: (row) => row.timestamp,
    },
];

export function AuthSessionPage() {
    const dispatch = useAppDispatch();
    const authState = useAppSelector((state) => state.auth);
    const [activeSection, setActiveSection] = useState<SettingsSection>('profile');
    const [permissionSearch, setPermissionSearch] = useState('');
    const [isEditing, setIsEditing] = useState(false);

    const meQuery = authApi.query.useGetProfile(true);
    const updateAccountMutation = authApi.mutation.useUpdateAccount();
    const activeUser = meQuery.data ?? authState.user;

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<FormPayloadAuth['Account']>({
        resolver: zodResolver(SchemaValidateAuth.updateAccount),
        defaultValues: { name: activeUser?.name ?? '', nip: activeUser?.nip ?? '' },
    });

    useEffect(() => {
        if (activeUser && !isEditing) {
            reset({ name: activeUser.name, nip: activeUser.nip ?? '' });
        }
    }, [activeUser, isEditing, reset]);

    const filteredPermissions = useMemo(() => {
        if (!activeUser) return [];
        const permissions: ScopedPermission[] = [
            ...activeUser.permissions.map((permission) => ({
                ...permission,
                scope: 'Global',
                resource: 'Account',
            })),
            ...activeUser.workspaces.flatMap((workspace) => [
                ...(workspace.role?.permissions ?? []).map((permission) => ({
                    ...permission,
                    scope: 'Workspace',
                    resource: workspace.name,
                })),
                ...workspace.projects.flatMap((project) =>
                    (project.role?.permissions ?? []).map((permission) => ({
                        ...permission,
                        scope: 'Project',
                        resource: `${workspace.name} / ${project.name}`,
                    })),
                ),
            ]),
        ];
        const query = permissionSearch.trim().toLowerCase();
        if (!query) return permissions;
        return permissions.filter(
            (permission) =>
                permission.name.toLowerCase().includes(query) ||
                permission.id.toLowerCase().includes(query) ||
                permission.module.toLowerCase().includes(query) ||
                permission.scope.toLowerCase().includes(query) ||
                permission.resource.toLowerCase().includes(query),
        );
    }, [activeUser, permissionSearch]);

    const beginEditing = () => {
        if (!activeUser) return;
        reset({ name: activeUser.name, nip: activeUser.nip ?? '' });
        setIsEditing(true);
    };

    const cancelEditing = () => {
        if (activeUser) reset({ name: activeUser.name, nip: activeUser.nip ?? '' });
        setIsEditing(false);
    };

    const saveProfile = handleSubmit(async (values) => {
        try {
            const name = values.name.trim();
            const nip = values.nip.trim();
            await updateAccountMutation.mutateAsync({ name, nip });
            if (activeUser) {
                dispatch(setCurrentUser({ ...activeUser, name, nip }));
            }
            setIsEditing(false);
            dispatch(
                pushToast({
                    title: 'Profile updated',
                    description: 'Your profile information has been saved.',
                    variant: 'success',
                }),
            );
        } catch (error) {
            dispatch(
                pushToast({
                    title: 'Profile update failed',
                    description: error instanceof Error ? error.message : 'Unable to save profile.',
                    variant: 'error',
                }),
            );
        }
    });

    const renderProfileContent = (user: In_AuthProfile) => (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-gray-100 pb-4 dark:border-gray-800 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                        Personal Information
                    </h2>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        View and manage your account information.
                    </p>
                </div>
                {isEditing ? (
                    <div className="flex shrink-0 items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={cancelEditing}
                            disabled={updateAccountMutation.isPending}
                        >
                            <X className="h-3.5 w-3.5" />
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="profile-edit-form"
                            size="sm"
                            isLoading={updateAccountMutation.isPending}
                        >
                            <Save className="h-3.5 w-3.5" />
                            Save
                        </Button>
                    </div>
                ) : (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={beginEditing}
                        disabled={!activeUser}
                    >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                    </Button>
                )}
            </div>

            <form
                id="profile-edit-form"
                onSubmit={saveProfile}
                className="grid gap-4 pt-5 sm:grid-cols-2"
            >
                <Input
                    label="Name"
                    readOnly={!isEditing}
                    error={isEditing ? errors.name?.message : undefined}
                    {...register('name')}
                />
                <Input label="Email" value={user.email} readOnly />
                <Input
                    label="NIP"
                    readOnly={!isEditing}
                    error={isEditing ? errors.nip?.message : undefined}
                    placeholder="Enter your nip"
                    {...register('nip')}
                />
                <Input
                    label="Account Status"
                    value={`${user.is_active ? 'Active' : 'Inactive'} · ${
                        user.is_email_verified ? 'Email Verified' : 'Pending Verification'
                    } · ${user.is_authenticated ? 'Authenticated' : 'Unauthenticated'}`}
                    readOnly
                />

                <Input
                    label="Email Status"
                    value={`${
                        user.is_email_verified ? 'Email Verified' : 'Pending Verification'
                    } · ${user.is_authenticated ? 'Authenticated' : 'Unauthenticated'}`}
                    readOnly
                />

                <Input
                    label="Auth Status"
                    value={`${user.is_authenticated ? 'Authenticated' : 'Unauthenticated'}`}
                    readOnly
                />

                <Input
                    label="Last Login"
                    value={user.last_login_at ? new Date(user.last_login_at).toLocaleString() : '—'}
                    readOnly
                />
                <Input
                    label="Assigned Roles"
                    value={
                        [
                            ...user.roles.map((role) => `${role.name} (global)`),
                            ...user.workspaces.flatMap((workspace) => [
                                ...(workspace.role
                                    ? [`${workspace.role.name} (${workspace.name})`]
                                    : []),
                                ...workspace.projects.flatMap((project) =>
                                    project.role
                                        ? [
                                              `${project.role.name} (${workspace.name} / ${project.name})`,
                                          ]
                                        : [],
                                ),
                            ]),
                        ].join(' · ') || 'None'
                    }
                    readOnly
                    className="sm:col-span-2"
                />
            </form>
        </section>
    );

    const renderPermissionsContent = () => (
        <section className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-gray-100 pb-4 dark:border-gray-800 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                        Scoped Permissions ({filteredPermissions.length})
                    </h2>
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        Global permissions and permissions from workspace and project roles.
                    </p>
                </div>
                <div className="w-full sm:w-64">
                    <Input
                        label="Search permissions"
                        type="search"
                        placeholder="Filter by name, module, scope or resource..."
                        value={permissionSearch}
                        onChange={(event) => setPermissionSearch(event.target.value)}
                    />
                </div>
            </div>

            {filteredPermissions.length === 0 ? (
                <p className="mt-5 text-sm text-gray-500 dark:text-gray-400">
                    {permissionSearch
                        ? `No permissions match "${permissionSearch}".`
                        : 'No effective permissions assigned.'}
                </p>
            ) : (
                <div className="mt-5 max-h-[32rem] overflow-auto rounded-xl border border-gray-200 dark:border-gray-800">
                    <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 border-b border-gray-200 bg-gray-50 text-gray-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-medium">
                                    Permission Name
                                </th>
                                <th scope="col" className="px-4 py-3 font-medium">
                                    Permission ID
                                </th>
                                <th scope="col" className="px-4 py-3 font-medium">
                                    Module
                                </th>
                                <th scope="col" className="px-4 py-3 font-medium">
                                    Scope / Resource
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                            {filteredPermissions.map((permission) => (
                                <tr
                                    key={`${permission.id}-${permission.scope}-${permission.resource}`}
                                    className="hover:bg-gray-50/80 dark:hover:bg-white/[0.02]"
                                >
                                    <td className="px-4 py-3 font-mono text-gray-900 dark:text-white/90">
                                        {permission.name}
                                    </td>
                                    <td className="px-4 py-3 font-mono text-[11px] text-gray-500 dark:text-gray-400">
                                        {permission.id}
                                    </td>
                                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                                        {permission.module}
                                    </td>
                                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                                        {permission.scope} · {permission.resource}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );

    return (
        <div className="space-y-6">
            <PageHeader
                title="Profile"
                description="Manage your profile, permissions, notifications and activity."
            />

            <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
                <nav
                    aria-label="Profile settings"
                    className="h-fit rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-800 dark:bg-gray-900"
                >
                    <div className="flex gap-1 overflow-x-auto lg:flex-col">
                        {SETTINGS_SECTIONS.map((section) => {
                            const Icon = section.icon;
                            const isSelected = activeSection === section.id;
                            return (
                                <button
                                    key={section.id}
                                    type="button"
                                    aria-current={isSelected ? 'page' : undefined}
                                    onClick={() => setActiveSection(section.id)}
                                    className={`inline-flex min-w-fit items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                                        isSelected
                                            ? 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white'
                                            : 'text-gray-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-white/[0.04]'
                                    }`}
                                >
                                    <Icon className="h-4 w-4 shrink-0" />
                                    {section.label}
                                </button>
                            );
                        })}
                    </div>
                </nav>

                <div
                    role="region"
                    className="min-w-0"
                    aria-label={
                        SETTINGS_SECTIONS.find((section) => section.id === activeSection)?.label
                    }
                >
                    {activeSection === 'profile' &&
                        (activeUser ? (
                            renderProfileContent(activeUser)
                        ) : meQuery.isLoading ? (
                            <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
                                {[0, 1, 2, 3].map((item) => (
                                    <div
                                        key={item}
                                        className="h-10 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800"
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 dark:border-red-900/50 dark:bg-red-950/30">
                                <div className="flex items-start gap-3 text-red-700 dark:text-red-300">
                                    <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
                                    <div>
                                        <p className="text-sm font-semibold">
                                            Unable to load profile
                                        </p>
                                        <p className="mt-1 text-xs">
                                            {meQuery.error instanceof Error
                                                ? meQuery.error.message
                                                : 'Your profile could not be loaded.'}
                                        </p>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="mt-3"
                                            onClick={() => void meQuery.refetch()}
                                        >
                                            Retry
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}

                    {activeSection === 'role-permission' &&
                        (activeUser ? (
                            renderPermissionsContent()
                        ) : (
                            <div className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-500 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-400">
                                {meQuery.isLoading
                                    ? 'Loading effective permissions...'
                                    : 'Profile data is unavailable.'}
                            </div>
                        ))}

                    {activeSection === 'notification' && (
                        <section className="rounded-2xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-900">
                            <div className="flex items-center gap-3">
                                <Bell className="h-5 w-5 text-gray-400" />
                                <div>
                                    <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                                        Notification
                                    </h2>
                                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                                        Notification preferences are not available yet.
                                    </p>
                                </div>
                            </div>
                        </section>
                    )}

                    {activeSection === 'log-activities' && (
                        <section className="space-y-4">
                            <div>
                                <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                                    Log Activities
                                </h2>
                                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                    Recent account activity.
                                </p>
                            </div>
                            <DataTable
                                data={EMPTY_ACTIVITIES}
                                columns={ACTIVITY_COLUMNS}
                                getRowKey={(activity) => activity.id}
                                emptyTitle="No activity yet"
                                emptyDescription="Activity records will appear here when activity logging is available."
                            />
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}
