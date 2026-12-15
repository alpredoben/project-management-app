/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
    ArrowLeft,
    CalendarClock,
    ChevronLeft,
    ChevronRight,
    CircleAlert,
    ImageIcon,
    Plus,
    Users,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { Select } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { projectApi } from '@/features/projects/api';
import { positionApi } from '@/features/master-data/position/api';
import { userAccessApi } from '@/features/access-control/api/access-control-api';
import { workspaceMemberApi } from '@/features/workspace-members/api';
import {
    SchemaValidateWorkspaceMember,
    type FormPayloadWorkspaceMember,
} from '@/features/workspace-members/schemas';
import type { In_WorkspaceMember } from '@/types/api-type';
import { useAppDispatch } from '@/store/hooks';
import { pushToast } from '@/store/slices/ui-slice';
import { workspaceApi } from '../api';
import { formatDate, getPublicUrlExpression, slashed } from '@/shared/libs/helper';
import { ROUTE_PATH_LIST } from '@/shared/constants';

// ─── Detail Field Component ──────────────────────────────────────────────────

function DetailField({
    icon,
    label,
    value,
    mono = false,
}: {
    icon: React.ReactNode;
    label: string;
    value: React.ReactNode;
    mono?: boolean;
}) {
    return (
        <div className="flex items-start gap-4 rounded-xl border border-gray-100 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-white/2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                {icon}
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500">
                    {label}
                </p>
                <div
                    className={`mt-1 break-all text-sm font-medium text-gray-900 dark:text-white/90 ${mono ? 'font-mono' : ''}`}
                >
                    {value}
                </div>
            </div>
        </div>
    );
}

// ─── Skeleton Loader Component ───────────────────────────────────────────────

function SkeletonField() {
    return (
        <div className="flex items-start gap-4 rounded-xl border border-gray-100 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-white/2.5">
            <div className="h-9 w-9 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
            <div className="flex-1 space-y-2">
                <div className="h-3 w-24 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
                <div className="h-4 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            </div>
        </div>
    );
}

// ─── Page Component ──────────────────────────────────────────────────────────

export function WorkspaceDetailPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [selectedProjectId, setSelectedProjectId] = useState('');
    const [isAssignOpen, setIsAssignOpen] = useState(false);

    const findQuery = workspaceApi.query.useFindById(id ?? null);
    const membersQuery = workspaceMemberApi.query.useFetchPaginationList(
        {
            page,
            limit,
            sort_by: 'joined_at',
            order_by: 'DESC',
            workspace_id: id ?? undefined,
            project_id: selectedProjectId || undefined,
        },
        Boolean(id),
    );
    const projectsQuery = projectApi.query.useFetchPaginationList({
        workspace_id: id ?? undefined,
        limit: 100,
    });
    const usersQuery = userAccessApi.query.useUsersList();
    const positionsQuery = positionApi.query.useFetchPaginationList({ limit: 100 });
    const createMemberMutation = workspaceMemberApi.mutation.useCreate();

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<FormPayloadWorkspaceMember['Member']>({
        resolver: zodResolver(SchemaValidateWorkspaceMember.member) as never,
        defaultValues: {
            workspace_id: id ?? '',
            user_id: '',
            position_id: '',
        },
    });

    useEffect(() => {
        setPage(1);
        setSelectedProjectId('');
        reset({ workspace_id: id ?? '', user_id: '', position_id: '' });
    }, [id, reset]);

    const projectOptions =
        projectsQuery.data?.items.map((project) => ({
            value: project.id,
            label: project.name,
        })) ?? [];
    const userOptions =
        usersQuery.data?.map((user) => ({
            value: user.id,
            label: `${user.name}${user.email ? ` (${user.email})` : ''}`,
        })) ?? [];
    const positionOptions =
        positionsQuery.data?.items.map((position) => ({
            value: position.id,
            label: position.name,
        })) ?? [];

    const openAssignModal = () => {
        reset({ workspace_id: id ?? '', user_id: '', position_id: '' });
        setIsAssignOpen(true);
    };

    const closeAssignModal = () => {
        setIsAssignOpen(false);
        reset({ workspace_id: id ?? '', user_id: '', position_id: '' });
    };

    const onAssignSubmit = async (values: FormPayloadWorkspaceMember['Member']) => {
        try {
            await createMemberMutation.mutateAsync({
                ...values,
                workspace_id: id ?? values.workspace_id,
            });
            setIsAssignOpen(false);
            dispatch(
                pushToast({
                    title: 'Workspace member assigned',
                    description: 'The member has been added to this workspace.',
                    variant: 'success',
                }),
            );
        } catch (error) {
            dispatch(
                pushToast({
                    title: 'Unable to assign member',
                    description: error instanceof Error ? error.message : 'An error occurred.',
                    variant: 'error',
                }),
            );
        }
    };

    const memberColumns: DataTableColumn<In_WorkspaceMember>[] = [
        {
            key: 'member',
            header: 'Member',
            render: (member) => (
                <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-900 dark:text-white">
                        {member.user?.name ?? '—'}
                    </p>
                    <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                        {member.user?.email ?? member.user?.nip ?? '—'}
                    </p>
                </div>
            ),
        },
        {
            key: 'position',
            header: 'Position',
            render: (member) => member.position?.name ?? 'Member',
        },
        {
            key: 'joined_at',
            header: 'Joined Date',
            render: (member) => formatDate(member.joined_at || member.created_at),
        },
    ];
    const totalPages = Math.max(1, membersQuery.data?.pagination?.total_pages ?? 1);
    const totalRows = membersQuery.data?.totalRows ?? 0;

    const goBack = () => navigate(slashed(ROUTE_PATH_LIST.WORKSPACE.WORKSPACE));

    // ── Missing ID guard ──────────────────────────────────────────────────────
    if (!id) {
        return (
            <div className="space-y-5">
                <PageHeader
                    title="Workspace Detail"
                    description="View detailed workspace parameters and configuration."
                />
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    The workspace ID is missing from the URL.
                    <Button variant="outline" size="sm" className="ml-3" onClick={goBack}>
                        Back to list
                    </Button>
                </div>
            </div>
        );
    }

    // ── Loading state ─────────────────────────────────────────────────────────
    if (findQuery.isLoading) {
        return (
            <div className="space-y-6">
                <PageHeader
                    title="Workspace Detail"
                    description="Loading workspace information..."
                    actions={
                        <Button variant="outline" onClick={goBack}>
                            <ArrowLeft className="h-4 w-4" />
                            Back to list
                        </Button>
                    }
                />
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                    <div className="border-b border-gray-100 bg-gray-50/80 px-6 py-4 dark:border-gray-800 dark:bg-white/2">
                        <div className="h-5 w-36 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
                    </div>
                    <div className="grid gap-4 p-6 sm:grid-cols-2">
                        {[0, 1, 2, 3, 4, 5].map((i) => (
                            <SkeletonField key={i} />
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    // ── Error state ───────────────────────────────────────────────────────────
    if (findQuery.error || !findQuery.data) {
        return (
            <div className="space-y-5">
                <PageHeader
                    title="Workspace Detail"
                    description="View detailed workspace parameters and configuration."
                    actions={
                        <Button variant="outline" onClick={goBack}>
                            <ArrowLeft className="h-4 w-4" />
                            Back to list
                        </Button>
                    }
                />
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5 dark:border-red-900/50 dark:bg-red-950/30">
                    <div className="flex items-start gap-3 text-red-700 dark:text-red-300">
                        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
                        <div className="min-w-0">
                            <p className="font-semibold">Unable to load workspace</p>
                            <p className="mt-1 break-words text-sm">
                                {findQuery.error?.message ??
                                    'The workspace record could not be found.'}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => void findQuery.refetch()}
                                >
                                    Retry
                                </Button>
                                <Button variant="outline" size="sm" onClick={goBack}>
                                    Back to list
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ── Data Loaded ───────────────────────────────────────────────────────────
    const data = findQuery.data;
    const fullLogoUrl = data.logo_url ? getPublicUrlExpression(data.logo_url) : null;

    return (
        <div className="space-y-6">
            <PageHeader
                title={data.name}
                description=""
                actions={
                    <Button variant="outline" onClick={goBack}>
                        <ArrowLeft className="h-4 w-4" />
                        Back to list
                    </Button>
                }
            />

            {/* Detail Fields Card */}
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                <div className="border-b border-gray-100 bg-gray-50/80 px-6 py-4 dark:border-gray-800 dark:bg-white/2">
                    <h3 className="text-sm font-semibold text-gray-700 dark:text-white/80">
                        Record Information
                    </h3>
                </div>
                <div className="grid gap-4 p-6 sm:grid-cols-3">
                    <DetailField
                        icon={<ImageIcon className="h-4 w-4" />}
                        label="Logo URL"
                        value={
                            data.logo_url ? (
                                <div className="flex items-center gap-2">
                                    {fullLogoUrl && (
                                        <a
                                            href={fullLogoUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center text-brand-600 hover:text-brand-700 dark:text-brand-400"
                                            title="Open full logo"
                                        >
                                            <span className="truncate">
                                                Click here to show logo
                                            </span>
                                        </a>
                                    )}
                                </div>
                            ) : (
                                '—  No Image Logo'
                            )
                        }
                        mono={Boolean(data.logo_url)}
                    />
                    <DetailField
                        icon={<CalendarClock className="h-4 w-4" />}
                        label="Created At"
                        value={formatDate(new Date(data.created_at).toLocaleString())}
                        mono
                    />
                    <DetailField
                        icon={<CalendarClock className="h-4 w-4" />}
                        label="Updated At"
                        value={formatDate(new Date(data.updated_at).toLocaleString())}
                        mono
                    />
                </div>
            </div>

            <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900 sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                            <Users className="h-4 w-4" />
                        </span>
                        <div>
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                                Workspace Members
                            </h2>
                            <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                                {totalRows} assigned {totalRows === 1 ? 'member' : 'members'}
                            </p>
                        </div>
                    </div>
                    <Button onClick={openAssignModal}>
                        <Plus className="h-4 w-4" />
                        Assign Member
                    </Button>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <label className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                        Project
                        <select
                            value={selectedProjectId}
                            onChange={(event) => {
                                setSelectedProjectId(event.target.value);
                                setPage(1);
                            }}
                            className="h-9 min-w-48 rounded-lg border border-gray-200 bg-white px-3 text-xs text-gray-700 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                        >
                            <option value="">All workspace members</option>
                            {projectOptions.map((project) => (
                                <option key={project.value} value={project.value}>
                                    {project.label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-medium text-gray-600 dark:text-gray-300">
                        Rows
                        <select
                            value={limit}
                            onChange={(event) => {
                                setLimit(Number(event.target.value));
                                setPage(1);
                            }}
                            className="h-9 rounded-lg border border-gray-200 bg-white px-3 text-xs text-gray-700 focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                        >
                            <option value={10}>10</option>
                            <option value={25}>25</option>
                            <option value={50}>50</option>
                        </select>
                    </label>
                </div>

                <DataTable<In_WorkspaceMember>
                    columns={memberColumns}
                    data={membersQuery.data?.items ?? []}
                    getRowKey={(member) => member.id}
                    isLoading={membersQuery.isLoading}
                    error={(membersQuery.error as Error | null) ?? null}
                    onRetry={() => void membersQuery.refetch()}
                    emptyTitle="No workspace members found"
                    emptyDescription="Assign a member to add them to this workspace."
                />

                <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        Page{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">{page}</span>{' '}
                        of{' '}
                        <span className="font-semibold text-gray-900 dark:text-white">
                            {totalPages}
                        </span>{' '}
                        · {totalRows} total
                    </p>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={page <= 1 || membersQuery.isLoading}
                            onClick={() => setPage((current) => Math.max(1, current - 1))}
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Previous
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={page >= totalPages || membersQuery.isLoading}
                            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                        >
                            Next
                            <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                </div>
            </section>

            <Modal
                isOpen={isAssignOpen}
                onClose={closeAssignModal}
                title="Assign Workspace Member"
                description={`Add a member to ${data.name}.`}
                size="md"
                footer={
                    <>
                        <Button
                            variant="outline"
                            type="button"
                            onClick={closeAssignModal}
                            disabled={isSubmitting || createMemberMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="workspace-member-assign-form"
                            isLoading={createMemberMutation.isPending}
                        >
                            Assign Member
                        </Button>
                    </>
                }
            >
                <form
                    id="workspace-member-assign-form"
                    onSubmit={handleSubmit(onAssignSubmit)}
                    className="space-y-4"
                >
                    <input type="hidden" {...register('workspace_id')} />
                    <Select
                        label="User (Member)"
                        placeholder="Select a user"
                        required
                        options={userOptions}
                        error={errors.user_id?.message}
                        {...register('user_id')}
                    />
                    <Select
                        label="Position"
                        placeholder="Select a position"
                        required
                        options={positionOptions}
                        error={errors.position_id?.message}
                        {...register('position_id')}
                    />
                </form>
            </Modal>
        </div>
    );
}
