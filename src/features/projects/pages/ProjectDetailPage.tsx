import { useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
    ArrowLeft,
    ArrowRight,
    Calendar,
    CalendarDays,
    Check,
    ChevronLeft,
    ChevronRight,
    CircleAlert,
    Clock,
    Download,
    FileText,
    Flag,
    GitBranch,
    Kanban,
    Paperclip,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Tag,
    Trash2,
    UploadCloud,
    CheckSquare,
    Crown,
    UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable';
import { DropdownSearch } from '@/components/ui/DropdownSearch';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { PageHeader } from '@/components/ui/PageHeader';
import { RichTextEditor } from '@/components/ui/RichTextEditor';
import { useAppDispatch } from '@/store/hooks';
import { pushToast } from '@/store/slices/ui-slice';
import { formatDate, getPublicUrlExpression, slashed } from '@/shared/libs/helper';
import { cn } from '@/shared/libs/cn';
import { ROUTE_PATH_LIST } from '@/shared/constants';
import { projectApi } from '../api';
import { projectMemberApi, type In_ProjectMember } from '../api/project-members';
import {
    downloadProjectAttachment,
    projectAttachmentApi,
    type In_ProjectAttachment,
} from '../api/project-attachments';
import { projectTaskMilestonesKeys, useProjectTasksMilestones } from '../api/tasks-milestones';
import { SchemaValidateProject, type FormPayloadProject } from '../schemas';
import { workspaceApi } from '@/features/workspace/api';
import { workspaceMemberApi } from '@/features/workspace-members/api';
import { taskApi } from '@/features/tasks/api';
import { SchemaValidateTask, type FormPayloadTask } from '@/features/tasks/schemas';
import { milestoneApi } from '@/features/milestone/api';
import { SchemaValidateMilestone, type FormPayloadMilestone } from '@/features/milestone/schemas';
import { taskTypeApi } from '@/features/master-data/task-types/api';
import { taskStatusApi } from '@/features/master-data/task-status/api';
import { projectStatusApi } from '@/features/master-data/project-status/api';
import { projectTypeApi } from '@/features/master-data/project-types/api';
import { roleAccessApi } from '@/features/access-control/api/access-control-api';

const ATTACHMENT_MAX_SIZE = 10 * 1024 * 1024;
const ATTACHMENT_EXTENSIONS = [
    '.pdf',
    '.doc',
    '.docx',
    '.xls',
    '.xlsx',
    '.ppt',
    '.pptx',
    '.txt',
    '.csv',
    '.png',
    '.jpg',
    '.jpeg',
    '.gif',
    '.webp',
    '.zip',
];

const PRIORITY_OPTIONS = [
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'urgent', label: 'Urgent' },
];

const MILESTONE_STATUS_OPTIONS = [
    {
        value: 'open',
        label: 'Open',
        subLabel: 'Active milestone target',
        dotColor: '#0ea5e9',
    },
    {
        value: 'finish',
        label: 'Finished',
        subLabel: 'Milestone target achieved',
        dotColor: '#10b981',
    },
] as const;

const formatFileSize = (size?: number | string | null): string => {
    if (size === null || size === undefined) return '—';
    const bytes = Number(size);
    if (!Number.isFinite(bytes) || bytes < 0) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// ─── Workspace Logo Preview Thumbnail ─────────────────────────────────────────

function WorkspaceLogoThumbnail({ url, name }: { url?: string | null; name: string }) {
    const [imageError, setImageError] = useState(false);
    const fullUrl = url ? getPublicUrlExpression(url) : null;

    if (fullUrl && !imageError) {
        return (
            <img
                src={fullUrl}
                alt={name}
                onError={() => setImageError(true)}
                className="h-10 w-10 shrink-0 rounded-xl object-cover border border-gray-200/80 dark:border-gray-700/80 shadow-xs"
            />
        );
    }

    const initials =
        name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0] ?? '')
            .join('')
            .toUpperCase() || 'WS';

    return (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-tr from-brand-600 to-indigo-500 text-xs font-bold text-white shadow-xs">
            {initials}
        </div>
    );
}

// ─── Status Badge Component ───────────────────────────────────────────────────

function StatusBadge({ name, colorCode }: { name: string; colorCode?: string | null }) {
    const customColor = colorCode && colorCode.trim().length > 0 ? colorCode : undefined;

    return (
        <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide border shadow-2xs"
            style={
                customColor
                    ? {
                          backgroundColor: `${customColor}18`,
                          borderColor: `${customColor}40`,
                          color: customColor,
                      }
                    : undefined
            }
        >
            <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: customColor || '#6366f1' }}
            />
            <span className={!customColor ? 'text-gray-700 dark:text-gray-300' : ''}>{name}</span>
        </span>
    );
}

// ─── Detail Field Component (NO IDs DISPLAYED) ────────────────────────────────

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
        <div className="flex items-start gap-4 rounded-xl border border-gray-100 bg-gray-50/60 p-4 transition-colors hover:bg-gray-50/90 dark:border-gray-800 dark:bg-white/2.5 dark:hover:bg-white/[0.04]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                {icon}
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                    {label}
                </p>
                <div
                    className={`mt-1 text-sm font-medium text-gray-900 dark:text-white/90 break-words ${mono ? 'font-mono' : ''}`}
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
                <div className="h-3 w-20 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
                <div className="h-4 w-40 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            </div>
        </div>
    );
}

// ─── Main ProjectDetailPage Component ─────────────────────────────────────────

export function ProjectDetailPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const queryClient = useQueryClient();

    // ─── Modals State ───────────────────────────────────────────────────────────
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isChangeStatusOpen, setIsChangeStatusOpen] = useState(false);
    const [selectedStatusId, setSelectedStatusId] = useState('');
    const [statusSearch, setStatusSearch] = useState('');
    const [isChangeTypeOpen, setIsChangeTypeOpen] = useState(false);
    const [selectedTypeId, setSelectedTypeId] = useState('');
    const [typeSearch, setTypeSearch] = useState('');
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
    const [isCreateMilestoneOpen, setIsCreateMilestoneOpen] = useState(false);
    const [isProjectMemberModalOpen, setIsProjectMemberModalOpen] = useState(false);
    const [editingProjectMember, setEditingProjectMember] = useState<In_ProjectMember | null>(null);
    const [deletingProjectMember, setDeletingProjectMember] = useState<In_ProjectMember | null>(
        null,
    );
    const [projectMemberUserId, setProjectMemberUserId] = useState('');
    const [projectMemberRoleId, setProjectMemberRoleId] = useState('');
    const [projectMembersPageState, setProjectMembersPageState] = useState<{
        projectId: string;
        page: number;
    }>(() => ({ projectId: id ?? '', page: 1 }));
    const projectMembersPage =
        projectMembersPageState.projectId === id ? projectMembersPageState.page : 1;
    const setProjectMembersPage = (nextPage: number | ((page: number) => number)) => {
        setProjectMembersPageState((current) => {
            const currentPage = current.projectId === id ? current.page : 1;
            return {
                projectId: id ?? '',
                page: typeof nextPage === 'function' ? nextPage(currentPage) : nextPage,
            };
        });
    };
    const [attachmentFile, setAttachmentFile] = useState<File | null>(null);
    const [attachmentFileError, setAttachmentFileError] = useState<string | null>(null);
    const [isAttachmentDragging, setIsAttachmentDragging] = useState(false);
    const [attachmentPageState, setAttachmentPageState] = useState<{
        projectId: string;
        page: number;
    }>(() => ({ projectId: id ?? '', page: 1 }));
    const attachmentPage = attachmentPageState.projectId === id ? attachmentPageState.page : 1;
    const setAttachmentPage = (nextPage: number | ((page: number) => number)) => {
        setAttachmentPageState((current) => {
            const currentPage = current.projectId === id ? current.page : 1;
            return {
                projectId: id ?? '',
                page: typeof nextPage === 'function' ? nextPage(currentPage) : nextPage,
            };
        });
    };
    const [milestonesPageState, setMilestonesPageState] = useState<{
        projectId: string;
        page: number;
    }>(() => ({ projectId: id ?? '', page: 1 }));
    const milestonesPage = milestonesPageState.projectId === id ? milestonesPageState.page : 1;
    const setMilestonesPage = (nextPage: number | ((page: number) => number)) => {
        setMilestonesPageState((current) => {
            const currentPage = current.projectId === id ? current.page : 1;
            return {
                projectId: id ?? '',
                page: typeof nextPage === 'function' ? nextPage(currentPage) : nextPage,
            };
        });
    };
    const [attachmentToDelete, setAttachmentToDelete] = useState<In_ProjectAttachment | null>(null);
    const [downloadingAttachmentId, setDownloadingAttachmentId] = useState<string | null>(null);
    const [tasksPageState, setTasksPageState] = useState<{
        projectId: string;
        page: number;
    }>(() => ({ projectId: id ?? '', page: 1 }));
    const tasksPage = tasksPageState.projectId === id ? tasksPageState.page : 1;
    const setTasksPage = (nextPage: number | ((page: number) => number)) => {
        setTasksPageState((current) => {
            const currentPage = current.projectId === id ? current.page : 1;
            return {
                projectId: id ?? '',
                page: typeof nextPage === 'function' ? nextPage(currentPage) : nextPage,
            };
        });
    };
    const attachmentInputRef = useRef<HTMLInputElement | null>(null);
    const projectMembersRef = useRef<HTMLDivElement | null>(null);

    // ─── Queries & Mutations ────────────────────────────────────────────────────
    const findQuery = projectApi.query.useFindById(id ?? null);
    const projectWorkspaceId =
        findQuery.data?.workspace_id ?? findQuery.data?.workspace?.id ?? undefined;
    const updateMutation = projectApi.mutation.useUpdate();
    const deleteMutation = projectApi.mutation.useDelete();
    const changeStatusMutation = projectApi.mutation.useChangeStatus();
    const changeTypeMutation = projectApi.mutation.useChangeType();
    const attachmentListQuery = projectAttachmentApi.query.useFetchPaginationList({
        projectId: id ?? '',
        page: attachmentPage,
        limit: 10,
    });
    const uploadAttachmentMutation = projectAttachmentApi.mutation.useUpload();
    const deleteAttachmentMutation = projectAttachmentApi.mutation.useDelete();
    const createTaskMutation = taskApi.mutation.useCreate();
    const createMilestoneMutation = milestoneApi.mutation.useCreate();
    const projectMembersQuery = projectMemberApi.query.useFetchPaginationList({
        project_id: id ?? '',
        page: projectMembersPage,
        limit: 10,
        sort_by: 'updated_at',
        order_by: 'DESC',
    });
    const projectWorkspaceMembersQuery = workspaceMemberApi.query.useFetchPaginationList(
        {
            workspace_id: projectWorkspaceId,
            page: 1,
            limit: 100,
            sort_by: 'joined_at',
            order_by: 'ASC',
        },
        Boolean(projectWorkspaceId),
    );
    const createProjectMemberMutation = projectMemberApi.mutation.useCreate();
    const updateProjectMemberMutation = projectMemberApi.mutation.useUpdate();
    const deleteProjectMemberMutation = projectMemberApi.mutation.useDelete();
    const setProjectMemberPicMutation = projectMemberApi.mutation.useSetPersonInCharge();
    const tasksMilestonesQuery = useProjectTasksMilestones({
        projectId: id ?? '',
        page: tasksPage,
        limit: 10,
    });

    // Reference queries
    const workspacesQuery = workspaceApi.query.useFetchPaginationList({
        limit: 100,
    });
    const statusesQuery = projectStatusApi.query.useFetchPaginationList({
        limit: 100,
    });
    const typesQuery = projectTypeApi.query.useFetchPaginationList({
        limit: 100,
    });
    const milestonesQuery = milestoneApi.query.useFetchPaginationList({
        project_id: id ?? undefined,
        limit: 100,
    });
    const projectMilestonesQuery = milestoneApi.query.useFetchPaginationList({
        page: milestonesPage,
        limit: 5,
        sort_by: 'updated_at',
        order_by: 'DESC',
        project_id: id ?? undefined,
    });
    const taskTypesQuery = taskTypeApi.query.useFetchPaginationList({
        limit: 100,
    });
    const taskStatusesQuery = taskStatusApi.query.useFetchPaginationList({
        limit: 100,
    });
    const projectRolesQuery = roleAccessApi.query.useRolesList({
        page: 1,
        limit: 100,
        exception_role_name: 'Super Admin',
        scope: 'project',
    });

    const projectRoleOptions =
        projectRolesQuery.data?.items.map((role) => ({
            value: role.id,
            label: role.name,
            subLabel: role.description || undefined,
        })) ?? [];

    const projectMemberOptions = useMemo(() => {
        const assignedUserIds = new Set(
            projectMembersQuery.data?.items
                .map((member) => member.user_id ?? member.user?.id)
                .filter((userId): userId is string => Boolean(userId)),
        );

        return (projectWorkspaceMembersQuery.data?.items ?? []).flatMap((member) => {
            const userId = member.user_id ?? member.user?.id;
            if (!userId || !member.user) return [];
            return [
                {
                    value: userId,
                    label: `${member.user.name}${member.user.email ? ` (${member.user.email})` : ''}`,
                    isAssigned: assignedUserIds.has(userId),
                },
            ];
        });
    }, [projectMembersQuery.data?.items, projectWorkspaceMembersQuery.data?.items]);

    const addProjectMemberOptions = projectMemberOptions
        .filter((option) => !option.isAssigned)
        .map(({ value, label }) => ({ value, label }));
    const editProjectMemberOptions = projectMemberOptions
        .filter(
            (option) =>
                !option.isAssigned ||
                option.value === (editingProjectMember?.user_id ?? editingProjectMember?.user?.id),
        )
        .map(({ value, label }) => ({ value, label }));

    const taskTypeOptions = useMemo(
        () =>
            taskTypesQuery.data?.items.map((taskType) => ({
                value: taskType.id,
                label: taskType.name,
                subLabel: taskType.description || undefined,
            })) ?? [],
        [taskTypesQuery.data?.items],
    );
    const taskStatusOptions = useMemo(
        () =>
            taskStatusesQuery.data?.items.map((taskStatus) => ({
                value: taskStatus.id,
                label: taskStatus.name,
                dotColor: taskStatus.color_code || '#6366f1',
            })) ?? [],
        [taskStatusesQuery.data?.items],
    );

    const project = findQuery.data;
    const currentStatusId = project?.project_status_id ?? project?.project_status?.id ?? '';
    const currentTypeId = project?.project_type_id ?? project?.project_type?.id ?? '';

    const workspaceOptions = useMemo(
        () =>
            workspacesQuery.data?.items.map((w) => ({
                value: w.id,
                label: w.name,
                subLabel: w.slug,
            })) ?? [],
        [workspacesQuery.data?.items],
    );

    const statusOptions = useMemo(
        () =>
            statusesQuery.data?.items.map((s) => ({
                value: s.id,
                label: s.name,
                dotColor: s.color_code || '#6366f1',
            })) ?? [],
        [statusesQuery.data?.items],
    );

    const typeOptions = useMemo(
        () =>
            typesQuery.data?.items.map((t) => ({
                value: t.id,
                label: t.name,
                subLabel: t.description || undefined,
            })) ?? [],
        [typesQuery.data?.items],
    );

    const filteredStatuses = useMemo(() => {
        const items = statusesQuery.data?.items ?? [];
        const q = statusSearch.trim().toLowerCase();
        if (!q) return items;
        return items.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                (s.description && s.description.toLowerCase().includes(q)),
        );
    }, [statusesQuery.data?.items, statusSearch]);

    const filteredTypes = useMemo(() => {
        const items = typesQuery.data?.items ?? [];
        const q = typeSearch.trim().toLowerCase();
        if (!q) return items;
        return items.filter(
            (t) =>
                t.name.toLowerCase().includes(q) ||
                (t.description && t.description.toLowerCase().includes(q)),
        );
    }, [typesQuery.data?.items, typeSearch]);

    const selectedStatusItem = useMemo(
        () => statusesQuery.data?.items.find((s) => s.id === selectedStatusId),
        [statusesQuery.data?.items, selectedStatusId],
    );

    const selectedTypeItem = useMemo(
        () => typesQuery.data?.items.find((t) => t.id === selectedTypeId),
        [typesQuery.data?.items, selectedTypeId],
    );

    // ─── Edit Form Setup ────────────────────────────────────────────────────────
    const {
        control,
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<FormPayloadProject['Project']>({
        resolver: zodResolver(SchemaValidateProject.project) as never,
    });
    const {
        control: taskControl,
        register: registerTask,
        handleSubmit: handleTaskSubmit,
        reset: resetTask,
        formState: { errors: taskErrors, isSubmitting: isTaskSubmitting },
    } = useForm<FormPayloadTask['Task']>({
        resolver: zodResolver(SchemaValidateTask.task) as never,
        defaultValues: {
            project_id: id ?? '',
            milestone_id: '',
            task_type_id: '',
            task_status_id: '',
            title: '',
            description: '',
            priority: 'medium',
            estimated_hours: 4,
            start_date: '',
            end_date: '',
            mom_number: '',
            mom_date: '',
        },
    });
    const {
        control: milestoneControl,
        register: registerMilestone,
        handleSubmit: handleMilestoneSubmit,
        reset: resetMilestone,
        formState: { errors: milestoneErrors, isSubmitting: isMilestoneSubmitting },
    } = useForm<FormPayloadMilestone['Milestone']>({
        resolver: zodResolver(SchemaValidateMilestone.milestone) as never,
        defaultValues: {
            project_id: id ?? '',
            title: '',
            description: '',
            status: 'open',
        },
    });

    const taskMilestoneOptions = useMemo(
        () =>
            milestonesQuery.data?.items.map((milestone) => ({
                value: milestone.id,
                label: milestone.title,
            })) ?? [],
        [milestonesQuery.data?.items],
    );

    const openCreateTaskModal = () => {
        resetTask({
            project_id: id ?? '',
            milestone_id: '',
            task_type_id: '',
            task_status_id: '',
            title: '',
            description: '',
            priority: 'medium',
            estimated_hours: 4,
            start_date: '',
            end_date: '',
            mom_number: '',
            mom_date: '',
        });
        setIsCreateTaskOpen(true);
    };

    const openCreateMilestoneModal = () => {
        resetMilestone({
            project_id: id ?? '',
            title: '',
            description: '',
            status: 'open',
        });
        setIsCreateMilestoneOpen(true);
    };

    const openAddProjectMemberModal = () => {
        setEditingProjectMember(null);
        setProjectMemberUserId('');
        setProjectMemberRoleId('');
        setIsProjectMemberModalOpen(true);
    };

    const openEditProjectMemberModal = (member: In_ProjectMember) => {
        setEditingProjectMember(member);
        setProjectMemberUserId(member.user_id ?? member.user?.id ?? '');
        setProjectMemberRoleId(member.role_id ?? member.role?.id ?? '');
        setIsProjectMemberModalOpen(true);
    };

    const handleProjectMemberSubmit = async () => {
        if (!id || !projectMemberUserId) return;
        try {
            if (editingProjectMember) {
                await updateProjectMemberMutation.mutateAsync({
                    id: editingProjectMember.id,
                    payload: {
                        user_id: projectMemberUserId,
                        role_id: projectMemberRoleId || null,
                    },
                });
            } else {
                await createProjectMemberMutation.mutateAsync({
                    project_id: id,
                    user_id: projectMemberUserId,
                    role_id: projectMemberRoleId || null,
                });
                setProjectMembersPage(1);
            }
            setIsProjectMemberModalOpen(false);
            dispatch(
                pushToast({
                    title: editingProjectMember ? 'Member updated' : 'Member added',
                    description: editingProjectMember
                        ? 'The project member assignment has been updated.'
                        : 'The user has been added to this project.',
                    variant: 'success',
                }),
            );
        } catch (error) {
            dispatch(
                pushToast({
                    title: editingProjectMember
                        ? 'Failed to update member'
                        : 'Failed to add member',
                    description: error instanceof Error ? error.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleDeleteProjectMember = async () => {
        if (!deletingProjectMember) return;
        const shouldShowPreviousPage =
            projectMembersPage > 1 && (projectMembersQuery.data?.items.length ?? 0) === 1;
        try {
            await deleteProjectMemberMutation.mutateAsync(deletingProjectMember.id);
            if (shouldShowPreviousPage) {
                setProjectMembersPage((page) => Math.max(1, page - 1));
            }
            setDeletingProjectMember(null);
            dispatch(
                pushToast({
                    title: 'Member removed',
                    description: 'The user has been removed from this project.',
                    variant: 'success',
                }),
            );
        } catch (error) {
            dispatch(
                pushToast({
                    title: 'Failed to remove member',
                    description: error instanceof Error ? error.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleSetProjectMemberPic = async (member: In_ProjectMember) => {
        const userId = member.user_id ?? member.user?.id;
        if (!id || !userId) return;
        try {
            await setProjectMemberPicMutation.mutateAsync({
                projectId: id,
                userId,
            });
            dispatch(
                pushToast({
                    title: 'PIC updated',
                    description: `${member.user?.name ?? 'Project member'} is now a person in charge.`,
                    variant: 'success',
                }),
            );
        } catch (error) {
            dispatch(
                pushToast({
                    title: 'Failed to set PIC',
                    description: error instanceof Error ? error.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleCreateMilestone = async (values: FormPayloadMilestone['Milestone']) => {
        if (!id) return;
        try {
            await createMilestoneMutation.mutateAsync({
                ...values,
                project_id: id,
            });
            await queryClient.invalidateQueries({
                queryKey: projectTaskMilestonesKeys.all,
            });
            setIsCreateMilestoneOpen(false);
            dispatch(
                pushToast({
                    title: 'Milestone created',
                    description: 'New milestone has been added to this project.',
                    variant: 'success',
                }),
            );
        } catch (error) {
            dispatch(
                pushToast({
                    title: 'Failed to create milestone',
                    description: error instanceof Error ? error.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleCreateTask = async (values: FormPayloadTask['Task']) => {
        if (!id) return;
        try {
            await createTaskMutation.mutateAsync({ ...values, project_id: id });
            setTasksPage(1);
            await queryClient.invalidateQueries({
                queryKey: projectTaskMilestonesKeys.all,
            });
            setIsCreateTaskOpen(false);
            dispatch(
                pushToast({
                    title: 'Task created',
                    description: 'New task has been added to this project.',
                    variant: 'success',
                }),
            );
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to create task',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const openEditModal = () => {
        if (!project) return;
        reset({
            workspace_id: project.workspace_id ?? project.workspace?.id ?? '',
            project_type_id: project.project_type_id ?? project.project_type?.id ?? '',
            project_status_id: project.project_status_id ?? project.project_status?.id ?? '',
            name: project.name,
            description: project.description ?? '',
            start_date: project.start_date ? project.start_date.slice(0, 10) : '',
            end_date: project.end_date ? project.end_date.slice(0, 10) : '',
        });
        setIsEditOpen(true);
    };

    const handleEditSubmit = async (values: FormPayloadProject['Project']) => {
        if (!id) return;
        try {
            await updateMutation.mutateAsync({
                id,
                payload: values,
            });
            dispatch(
                pushToast({
                    title: 'Project updated',
                    description: 'Project details have been successfully updated.',
                    variant: 'success',
                }),
            );
            setIsEditOpen(false);
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to update project',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleDelete = async () => {
        if (!id) return;
        try {
            await deleteMutation.mutateAsync(id);
            dispatch(
                pushToast({
                    title: 'Project deleted',
                    description: 'The project record has been deleted.',
                    variant: 'success',
                }),
            );
            navigate(slashed(ROUTE_PATH_LIST.PROJECT.PROJECT));
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to delete project',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleQuickStatusSubmit = async () => {
        if (!id || !selectedStatusId) return;
        try {
            await changeStatusMutation.mutateAsync({
                id,
                payload: { project_status_id: selectedStatusId },
            });
            dispatch(
                pushToast({
                    title: 'Status updated',
                    description: 'Project lifecycle status has been updated.',
                    variant: 'success',
                }),
            );
            setIsChangeStatusOpen(false);
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to update status',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleQuickTypeSubmit = async () => {
        if (!id || !selectedTypeId) return;
        try {
            await changeTypeMutation.mutateAsync({
                id,
                payload: { project_type_id: selectedTypeId },
            });
            dispatch(
                pushToast({
                    title: 'Project type updated',
                    description: 'Project classification type has been updated.',
                    variant: 'success',
                }),
            );
            setIsChangeTypeOpen(false);
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to update type',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const goBack = () => navigate(slashed(ROUTE_PATH_LIST.PROJECT.PROJECT));

    const selectAttachmentFile = (file?: File) => {
        if (!file) return;
        const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
        if (!ATTACHMENT_EXTENSIONS.includes(extension)) {
            setAttachmentFile(null);
            setAttachmentFileError(
                `File type is not allowed. Use: ${ATTACHMENT_EXTENSIONS.join(', ')}.`,
            );
            return;
        }
        if (file.size > ATTACHMENT_MAX_SIZE) {
            setAttachmentFile(null);
            setAttachmentFileError('File size must not exceed 10 MB.');
            return;
        }
        setAttachmentFile(file);
        setAttachmentFileError(null);
    };

    const closeUploadModal = () => {
        if (uploadAttachmentMutation.isPending) return;
        setIsUploadOpen(false);
        setAttachmentFile(null);
        setAttachmentFileError(null);
    };

    const handleUploadAttachment = async () => {
        if (!id || !attachmentFile) return;
        try {
            await uploadAttachmentMutation.mutateAsync({
                projectId: id,
                file: attachmentFile,
            });
            setAttachmentPage(1);
            setIsUploadOpen(false);
            setAttachmentFile(null);
            setAttachmentFileError(null);
            dispatch(
                pushToast({
                    title: 'File uploaded',
                    description: 'The attachment has been added to this project.',
                    variant: 'success',
                }),
            );
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to upload file',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleDeleteAttachment = async () => {
        if (!id || !attachmentToDelete) return;
        const shouldShowPreviousPage =
            attachmentPage > 1 && (attachmentListQuery.data?.items.length ?? 0) === 1;
        try {
            await deleteAttachmentMutation.mutateAsync({
                projectId: id,
                attachmentId: attachmentToDelete.id,
            });
            if (shouldShowPreviousPage) {
                setAttachmentPage((page) => Math.max(1, page - 1));
            }
            setAttachmentToDelete(null);
            dispatch(
                pushToast({
                    title: 'File deleted',
                    description: 'The attachment has been removed from this project.',
                    variant: 'success',
                }),
            );
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to delete file',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        }
    };

    const handleDownloadAttachment = async (attachment: In_ProjectAttachment) => {
        if (!id) return;
        setDownloadingAttachmentId(attachment.id);
        try {
            const blob = await downloadProjectAttachment(id, attachment.id);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = attachment.file_name;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        } catch (err) {
            dispatch(
                pushToast({
                    title: 'Failed to download file',
                    description: err instanceof Error ? err.message : 'An error occurred',
                    variant: 'error',
                }),
            );
        } finally {
            setDownloadingAttachmentId(null);
        }
    };

    const projectMemberColumns: DataTableColumn<In_ProjectMember>[] = [
        {
            key: 'member',
            header: 'Member',
            render: (member) => {
                const name = member.user?.name ?? 'Unknown user';
                const initials =
                    name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0] ?? '')
                        .join('')
                        .toUpperCase() || 'U';
                return (
                    <div className="flex min-w-48 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                            {initials}
                        </span>
                        <div className="min-w-0">
                            <p className="truncate font-medium text-gray-900 dark:text-white/90">
                                {name}
                            </p>
                            <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                                {member.user?.email ?? member.user?.nip ?? '—'}
                            </p>
                        </div>
                    </div>
                );
            },
        },
        {
            key: 'person_in_charge',
            header: 'PIC',
            render: (member) =>
                member.person_in_charge ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-900/25 dark:text-amber-300">
                        <Crown className="h-3.5 w-3.5" />
                        Person in charge
                    </span>
                ) : (
                    <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                ),
        },
        {
            key: 'created_at',
            header: 'Added',
            render: (member) => (
                <span className="whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                    {member.created_at ? formatDate(member.created_at) : '—'}
                </span>
            ),
        },
        {
            key: 'actions',
            header: 'Actions',
            align: 'right',
            className: 'w-52',
            render: (member) => (
                <div className="flex items-center justify-end gap-1.5">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditProjectMemberModal(member)}
                        aria-label={`Update ${member.user?.name ?? 'project member'}`}
                        className="gap-1.5"
                    >
                        <Pencil className="h-3.5 w-3.5" />
                        Update
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeletingProjectMember(member)}
                        aria-label={`Delete ${member.user?.name ?? 'project member'}`}
                        className="gap-1.5 text-red-600 hover:text-red-700 dark:text-red-400"
                    >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        disabled={
                            Boolean(member.person_in_charge) ||
                            setProjectMemberPicMutation.isPending
                        }
                        onClick={() => void handleSetProjectMemberPic(member)}
                        aria-label={`Set PIC for ${member.user?.name ?? 'project member'}`}
                        className="gap-1.5"
                    >
                        <Crown className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        Set PIC
                    </Button>
                </div>
            ),
        },
    ];

    // ── Missing ID Guard ────────────────────────────────────────────────────────
    if (!id) {
        return (
            <div className="space-y-5">
                <PageHeader
                    title="Project Detail"
                    description="View detailed project attributes and schedule."
                />
                <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    The project ID is missing from the URL.
                    <Button variant="outline" size="sm" className="ml-3" onClick={goBack}>
                        Back to projects
                    </Button>
                </div>
            </div>
        );
    }

    // ── Loading State ───────────────────────────────────────────────────────────
    if (findQuery.isLoading) {
        return (
            <div className="space-y-6">
                <PageHeader
                    title="Project Detail"
                    description="Loading project specifications..."
                    actions={
                        <Button variant="outline" onClick={goBack}>
                            <ArrowLeft className="h-4 w-4" />
                            Back to projects
                        </Button>
                    }
                />
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
                    <div className="border-b border-gray-100 bg-gray-50/80 px-6 py-4 dark:border-gray-800 dark:bg-white/[0.02]">
                        <div className="h-5 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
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

    // ── Error State ─────────────────────────────────────────────────────────────
    if (findQuery.error || !project) {
        return (
            <div className="space-y-5">
                <PageHeader
                    title="Project Detail"
                    description="View detailed project attributes and schedule."
                    actions={
                        <Button variant="outline" onClick={goBack}>
                            <ArrowLeft className="h-4 w-4" />
                            Back to projects
                        </Button>
                    }
                />
                <div className="rounded-2xl border border-red-200 bg-red-50 p-6 dark:border-red-900/50 dark:bg-red-950/30">
                    <div className="flex items-start gap-3 text-red-700 dark:text-red-300">
                        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" />
                        <div className="min-w-0">
                            <p className="font-semibold text-base">Unable to load project</p>
                            <p className="mt-1 wrap-break-word text-sm text-red-600 dark:text-red-400">
                                {findQuery.error?.message ??
                                    'The requested project could not be found.'}
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => void findQuery.refetch()}
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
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

    return (
        <div className="space-y-6">
            {/* ─── Page Title & Action Bar (Actions Below Title) ───────────────────── */}
            <div className="space-y-4">
                <div>
                    <h1 className="font-display text-xl font-semibold tracking-tight text-gray-900 sm:text-2xl dark:text-white/90">
                        {project.name}
                    </h1>
                </div>

                {/* Action Buttons Row (Turun ke bawah judul) */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <Button variant="outline" onClick={goBack} className="gap-1.5">
                        <ArrowLeft className="h-4 w-4" />
                        <span>Back</span>
                    </Button>

                    {/* Upload File */}
                    <Button
                        variant="outline"
                        onClick={() => setIsUploadOpen(true)}
                        className="gap-1.5"
                    >
                        <UploadCloud className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                        <span>Upload File</span>
                    </Button>

                    {/* Create New Task */}
                    <Button onClick={openCreateTaskModal} className="gap-1.5">
                        <Plus className="h-4 w-4" />
                        <span>Create New Task</span>
                    </Button>

                    {/* Create New Milestone */}
                    <Button
                        onClick={openCreateMilestoneModal}
                        className="gap-1.5 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 focus-visible:ring-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                        <Plus className="h-4 w-4" />
                        <span>Create New Milestone</span>
                    </Button>

                    <Button
                        onClick={openAddProjectMemberModal}
                        className="gap-1.5 bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-600"
                    >
                        <UserPlus className="h-4 w-4" />
                        <span>Add Member</span>
                    </Button>

                    {/* Task Tracking */}
                    <Button
                        variant="outline"
                        onClick={() => navigate(slashed(ROUTE_PATH_LIST.PROJECT.TASK_TRACKING(id)))}
                        className="gap-1.5"
                    >
                        <Kanban className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Task Tracking</span>
                    </Button>

                    {/* Edit Project */}
                    <Button onClick={openEditModal} className="gap-1.5">
                        <Pencil className="h-4 w-4" />
                        <span>Edit Project</span>
                    </Button>

                    {/* Delete */}
                    <Button
                        variant="danger"
                        onClick={() => setIsDeleteOpen(true)}
                        className="gap-1.5"
                    >
                        <Trash2 className="h-4 w-4" />
                        <span>Delete</span>
                    </Button>
                </div>
            </div>

            {/* ─── Hero Overview Card ──────────────────────────────────────────────── */}
            <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-white/2">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    {/* Badge di sebelah kiri */}
                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Project Status Value */}
                        <div>
                            <StatusBadge
                                name={project.project_status?.name ?? 'Unknown Status'}
                                colorCode={project.project_status?.color_code}
                            />
                        </div>

                        {/* Project Key Value */}
                        <div>
                            <StatusBadge name={project.key ?? ''} colorCode="#73027D" />
                        </div>

                        {/* Project Type Value */}
                        {project.project_type?.name && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-800/80 dark:bg-indigo-950/40 dark:text-indigo-300">
                                <Tag className="h-3 w-3" />
                                <span>{project.project_type.name}</span>
                            </span>
                        )}
                    </div>

                    {/* Button di sebelah kanan */}
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end sm:shrink-0">
                        {/* Change Status */}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSelectedStatusId(currentStatusId);
                                setStatusSearch('');
                                setIsChangeStatusOpen(true);
                            }}
                            className="gap-1.5"
                        >
                            <GitBranch className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
                            Change Status
                        </Button>

                        {/* Change Type */}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setSelectedTypeId(currentTypeId);
                                setTypeSearch('');
                                setIsChangeTypeOpen(true);
                            }}
                            className="gap-1.5"
                        >
                            <Tag className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                            Change Type
                        </Button>
                    </div>
                </div>

                <div className="mt-5 rounded-xl border border-gray-100 bg-gray-50/70 p-4 text-xs text-gray-600 dark:border-gray-800/60 dark:bg-white/1.5 dark:text-gray-300">
                    <p className="font-semibold uppercase tracking-wider text-[10px] text-gray-400 dark:text-gray-500 mb-1">
                        Project Description & Scope
                    </p>
                    <p className="leading-relaxed">
                        {project.description || 'No project description has been added.'}
                    </p>
                </div>
            </div>

            {/* ─── Grid Information Cards (NO IDs DISPLAYED) ───────────────────────── */}
            <div className="grid gap-6 lg:grid-cols-2">
                {/* Card 1: Workspace & Classification Context */}
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-white/[0.02]">
                    <div className="border-b border-gray-100 bg-gray-50/50 px-6 py-4 dark:border-gray-800 dark:bg-white/[0.01]">
                        <h3 className="font-display text-sm font-semibold text-gray-900 dark:text-white/90">
                            Workspace & Classification
                        </h3>
                        <p className="text-xs text-gray-400 dark:text-gray-500">
                            Contextual assignments and categorization.
                        </p>
                    </div>
                    <div className="space-y-4 p-6">
                        {/* Workspace detail item */}
                        <div className="flex items-center gap-4 rounded-xl border border-gray-100 bg-gray-50/60 p-4 dark:border-gray-800 dark:bg-white/2.5">
                            <WorkspaceLogoThumbnail
                                url={project.workspace?.logo_url}
                                name={project.workspace?.name ?? 'Workspace'}
                            />
                            <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                    Workspace
                                </p>
                                <p className="mt-0.5 text-sm font-bold text-gray-900 dark:text-white">
                                    {project.workspace?.name ?? '—'}
                                </p>
                                {project.workspace?.slug && (
                                    <p className="font-mono text-xs text-gray-400 dark:text-gray-500">
                                        {project.workspace.slug}
                                    </p>
                                )}
                            </div>
                        </div>

                        <DetailField
                            icon={<Tag className="h-4 w-4" />}
                            label="Project Type"
                            value={
                                <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <span>
                                            {project.project_type?.name ?? 'Not classified'}
                                        </span>
                                        {project.project_type?.description && (
                                            <p className="text-xs text-gray-400 dark:text-gray-500 font-normal">
                                                {project.project_type.description}
                                            </p>
                                        )}
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setSelectedTypeId(currentTypeId);
                                            setTypeSearch('');
                                            setIsChangeTypeOpen(true);
                                        }}
                                        className="h-7 text-xs text-indigo-600 dark:text-indigo-400"
                                    >
                                        Change
                                    </Button>
                                </div>
                            }
                        />

                        <DetailField
                            icon={<GitBranch className="h-4 w-4" />}
                            label="Lifecycle Status"
                            value={
                                <div className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <span className="font-semibold text-gray-900 dark:text-white">
                                            {project.project_status?.name ?? 'Not set'}
                                        </span>
                                        {project.project_status?.sequence_order !== undefined && (
                                            <p className="text-xs text-gray-400 dark:text-gray-500 font-normal">
                                                Lifecycle Step #
                                                {project.project_status.sequence_order}
                                            </p>
                                        )}
                                    </div>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                            setSelectedStatusId(currentStatusId);
                                            setStatusSearch('');
                                            setIsChangeStatusOpen(true);
                                        }}
                                        className="h-7 text-xs text-brand-600 dark:text-brand-400"
                                    >
                                        Change
                                    </Button>
                                </div>
                            }
                        />
                    </div>
                </div>

                {/* Card 2: Timeline & Audit Trail */}
                <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-white/[0.02]">
                    <div className="border-b border-gray-100 bg-gray-50/50 px-6 py-4 dark:border-gray-800 dark:bg-white/[0.01]">
                        <h3 className="font-display text-sm font-semibold text-gray-900 dark:text-white/90">
                            Timeline & Schedule
                        </h3>
                        <p className="text-xs text-gray-400 dark:text-gray-500">
                            Project lifespan, planned milestones, and audit timestamps.
                        </p>
                    </div>
                    <div className="grid gap-4 p-6 sm:grid-cols-2">
                        <DetailField
                            icon={<Calendar className="h-4 w-4" />}
                            label="Start Date"
                            value={formatDate(project.start_date, 'D MMMM YYYY')}
                        />

                        <DetailField
                            icon={<CalendarDays className="h-4 w-4" />}
                            label="Target End Date"
                            value={formatDate(project.end_date, 'D MMMM YYYY')}
                        />

                        <DetailField
                            icon={<Clock className="h-4 w-4" />}
                            label="Record Created At"
                            value={formatDate(project.created_at)}
                        />

                        <DetailField
                            icon={<Clock className="h-4 w-4" />}
                            label="Last Updated At"
                            value={formatDate(project.updated_at)}
                        />
                    </div>
                </div>
            </div>

            {/* ─── Project Members ───────────────────────────────────────────────── */}
            <section
                ref={projectMembersRef}
                aria-labelledby="project-members-heading"
                className="scroll-mt-6 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-white/[0.02]"
            >
                <div className="flex flex-col gap-3 border-b border-gray-100 bg-gray-50/50 px-6 py-4 dark:border-gray-800 dark:bg-white/[0.01] sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3
                            id="project-members-heading"
                            className="font-display text-sm font-semibold text-gray-900 dark:text-white/90"
                        >
                            List Members
                        </h3>
                        <p className="text-xs text-gray-400 dark:text-gray-500">
                            People assigned to this project.
                        </p>
                    </div>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                        {projectMembersQuery.data?.totalRows ?? 0} members
                    </span>
                </div>

                <DataTable
                    data={projectMembersQuery.data?.items ?? []}
                    columns={projectMemberColumns}
                    getRowKey={(member) => member.id}
                    isLoading={projectMembersQuery.isLoading}
                    error={projectMembersQuery.error}
                    onRetry={() => void projectMembersQuery.refetch()}
                    emptyTitle="No project members yet"
                    emptyDescription="Add people to this project to collaborate with your team."
                    emptyAction={
                        <Button size="sm" onClick={openAddProjectMemberModal}>
                            <UserPlus className="h-4 w-4" />
                            Add Member
                        </Button>
                    }
                />

                {projectMembersQuery.data?.pagination && (
                    <div className="flex flex-col gap-3 border-t border-gray-100 px-6 py-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400 sm:flex-row sm:items-center sm:justify-between">
                        <p>
                            Page{' '}
                            <span className="font-semibold text-gray-800 dark:text-white/90">
                                {projectMembersQuery.data.pagination.current_page}
                            </span>{' '}
                            of{' '}
                            <span className="font-semibold text-gray-800 dark:text-white/90">
                                {projectMembersQuery.data.pagination.total_pages}
                            </span>
                        </p>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="gap-1"
                                disabled={
                                    !projectMembersQuery.data.pagination.has_previous_page ||
                                    projectMembersQuery.isFetching
                                }
                                onClick={() =>
                                    setProjectMembersPage((page) => Math.max(1, page - 1))
                                }
                            >
                                <ChevronLeft className="h-3.5 w-3.5" />
                                Previous
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                className="gap-1"
                                disabled={
                                    !projectMembersQuery.data.pagination.has_next_page ||
                                    projectMembersQuery.isFetching
                                }
                                onClick={() => setProjectMembersPage((page) => page + 1)}
                            >
                                Next
                                <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>
                )}
            </section>

            {/* ─── Project Milestones ────────────────────────────────────────────── */}
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-white/[0.02]">
                <div className="flex flex-col gap-3 border-b border-gray-100 bg-gray-50/50 px-6 py-4 dark:border-gray-800 dark:bg-white/[0.01] sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h3 className="font-display text-sm font-semibold text-gray-900 dark:text-white/90">
                            Milestones
                        </h3>
                        <p className="text-xs text-gray-400 dark:text-gray-500">
                            Milestones for this project, ordered by most recently updated.
                        </p>
                    </div>
                    {projectMilestonesQuery.data?.pagination && (
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                            {projectMilestonesQuery.data.pagination.total_items} milestones
                        </span>
                    )}
                </div>

                {projectMilestonesQuery.isError ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-6">
                        <p className="text-sm text-red-600 dark:text-red-400">
                            Failed to load project milestones:{' '}
                            {projectMilestonesQuery.error.message}
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void projectMilestonesQuery.refetch()}
                        >
                            Retry
                        </Button>
                    </div>
                ) : projectMilestonesQuery.isLoading ? (
                    <div className="space-y-3 p-6" aria-label="Loading project milestones">
                        {[0, 1, 2].map((item) => (
                            <div
                                key={item}
                                className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-white/[0.04]"
                            />
                        ))}
                    </div>
                ) : (projectMilestonesQuery.data?.items.length ?? 0) === 0 ? (
                    <div className="p-8 text-center">
                        <Flag className="mx-auto h-6 w-6 text-gray-400" />
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            No milestones have been added to this project.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="divide-y divide-gray-100 dark:divide-gray-800">
                            {projectMilestonesQuery.data?.items.map((milestone) => {
                                const isFinished = [
                                    'finish',
                                    'finished',
                                    'completed',
                                    'closed',
                                ].includes((milestone.status ?? 'open').toLowerCase());
                                return (
                                    <div
                                        key={milestone.id}
                                        className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                                    >
                                        <div className="flex min-w-0 items-start gap-3">
                                            <span
                                                className={cn(
                                                    'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                                                    isFinished
                                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                                        : 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
                                                )}
                                            >
                                                <Flag className="h-4 w-4" />
                                            </span>
                                            <div className="min-w-0">
                                                <p className="break-words text-sm font-medium text-gray-900 dark:text-white/90">
                                                    {milestone.title}
                                                </p>
                                                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                                    Updated {formatDate(milestone.updated_at)}
                                                </p>
                                            </div>
                                        </div>
                                        <StatusBadge
                                            name={isFinished ? 'Finished' : 'Open'}
                                            colorCode={isFinished ? '#10b981' : '#0ea5e9'}
                                        />
                                    </div>
                                );
                            })}
                        </div>

                        {projectMilestonesQuery.data?.pagination && (
                            <div className="flex flex-col gap-3 border-t border-gray-100 px-6 py-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400 sm:flex-row sm:items-center sm:justify-between">
                                <p>
                                    Page{' '}
                                    <span className="font-semibold text-gray-800 dark:text-white/90">
                                        {projectMilestonesQuery.data.pagination.current_page}
                                    </span>{' '}
                                    of{' '}
                                    <span className="font-semibold text-gray-800 dark:text-white/90">
                                        {projectMilestonesQuery.data.pagination.total_pages}
                                    </span>
                                </p>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1"
                                        disabled={
                                            !projectMilestonesQuery.data.pagination
                                                .has_previous_page ||
                                            projectMilestonesQuery.isFetching
                                        }
                                        onClick={() =>
                                            setMilestonesPage((page) => Math.max(1, page - 1))
                                        }
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1"
                                        disabled={
                                            !projectMilestonesQuery.data.pagination.has_next_page ||
                                            projectMilestonesQuery.isFetching
                                        }
                                        onClick={() => setMilestonesPage((page) => page + 1)}
                                    >
                                        Next
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* ─── Project Files ─────────────────────────────────────────────────── */}
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-white/[0.02]">
                <div className="border-b border-gray-100 bg-gray-50/50 px-6 py-4 dark:border-gray-800 dark:bg-white/[0.01]">
                    <h3 className="font-display text-sm font-semibold text-gray-900 dark:text-white/90">
                        Project Files
                    </h3>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                        Files attached to this project.
                    </p>
                </div>

                {attachmentListQuery.isError ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-6">
                        <p className="text-sm text-red-600 dark:text-red-400">
                            Failed to load project files: {attachmentListQuery.error.message}
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void attachmentListQuery.refetch()}
                        >
                            Retry
                        </Button>
                    </div>
                ) : attachmentListQuery.isLoading ? (
                    <div className="space-y-3 p-6" aria-label="Loading project files">
                        {[0, 1, 2].map((item) => (
                            <div
                                key={item}
                                className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-white/[0.04]"
                            />
                        ))}
                    </div>
                ) : (attachmentListQuery.data?.items.length ?? 0) === 0 ? (
                    <div className="p-8 text-center">
                        <Paperclip className="mx-auto h-6 w-6 text-gray-400" />
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            No files have been added to this project.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="divide-y divide-gray-100 dark:divide-gray-800">
                            {attachmentListQuery.data?.items.map((attachment) => (
                                <div
                                    key={attachment.id}
                                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="flex min-w-0 items-start gap-3">
                                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                                            <FileText className="h-4 w-4" />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="break-all text-sm font-medium text-gray-900 dark:text-white/90">
                                                {attachment.file_name}
                                            </p>
                                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                                {formatFileSize(attachment.file_size)}
                                                {attachment.created_at
                                                    ? ` · ${formatDate(attachment.created_at)}`
                                                    : ''}
                                            </p>
                                            {attachment.description && (
                                                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                                    {attachment.description}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="gap-1.5"
                                            isLoading={downloadingAttachmentId === attachment.id}
                                            disabled={downloadingAttachmentId !== null}
                                            onClick={() =>
                                                void handleDownloadAttachment(attachment)
                                            }
                                        >
                                            <Download className="h-3.5 w-3.5" />
                                            Download
                                        </Button>
                                        <Button
                                            variant="danger"
                                            size="sm"
                                            className="gap-1.5"
                                            onClick={() => setAttachmentToDelete(attachment)}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                            Delete
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {attachmentListQuery.data?.pagination && (
                            <div className="flex flex-col gap-3 border-t border-gray-100 px-6 py-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400 sm:flex-row sm:items-center sm:justify-between">
                                <p>
                                    Page{' '}
                                    <span className="font-semibold text-gray-800 dark:text-white/90">
                                        {attachmentListQuery.data.pagination.current_page}
                                    </span>{' '}
                                    of{' '}
                                    <span className="font-semibold text-gray-800 dark:text-white/90">
                                        {attachmentListQuery.data.pagination.total_pages}
                                    </span>{' '}
                                    · {attachmentListQuery.data.pagination.total_items} files
                                </p>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1"
                                        disabled={
                                            !attachmentListQuery.data.pagination
                                                .has_previous_page || attachmentListQuery.isFetching
                                        }
                                        onClick={() =>
                                            setAttachmentPage((page) => Math.max(1, page - 1))
                                        }
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1"
                                        disabled={
                                            !attachmentListQuery.data.pagination.has_next_page ||
                                            attachmentListQuery.isFetching
                                        }
                                        onClick={() => setAttachmentPage((page) => page + 1)}
                                    >
                                        Next
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* ─── Tasks & Milestones ────────────────────────────────────────────── */}
            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-gray-800 dark:bg-white/[0.02]">
                <div className="border-b border-gray-100 bg-gray-50/50 px-6 py-4 dark:border-gray-800 dark:bg-white/[0.01]">
                    <h3 className="font-display text-sm font-semibold text-gray-900 dark:text-white/90">
                        Tasks &amp; Milestones
                    </h3>
                    <p className="text-xs text-gray-400 dark:text-gray-500">
                        Tasks and their associated milestones, types, and statuses.
                    </p>
                </div>

                {tasksMilestonesQuery.isError ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-6">
                        <p className="text-sm text-red-600 dark:text-red-400">
                            Failed to load project tasks: {tasksMilestonesQuery.error.message}
                        </p>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void tasksMilestonesQuery.refetch()}
                        >
                            Retry
                        </Button>
                    </div>
                ) : tasksMilestonesQuery.isLoading ? (
                    <div className="space-y-3 p-6" aria-label="Loading project tasks">
                        {[0, 1, 2].map((item) => (
                            <div
                                key={item}
                                className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-white/[0.04]"
                            />
                        ))}
                    </div>
                ) : (tasksMilestonesQuery.data?.items.length ?? 0) === 0 ? (
                    <div className="p-8 text-center">
                        <CheckSquare className="mx-auto h-6 w-6 text-gray-400" />
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                            No tasks have been added to this project.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="divide-y divide-gray-100 dark:divide-gray-800">
                            {tasksMilestonesQuery.data?.items.map((task) => (
                                <div
                                    key={task.id}
                                    className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="flex min-w-0 items-start gap-3">
                                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                                            <CheckSquare className="h-4 w-4" />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="break-words text-sm font-medium text-gray-900 dark:text-white/90">
                                                {task.task_name ?? task.title ?? 'Untitled task'}
                                            </p>
                                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                                Milestone: {task.milestone_name || '—'}
                                                {' · '}
                                                Type: {task.type_name || '—'}
                                                {' · '}
                                                Status: {task.status_name || '—'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        {tasksMilestonesQuery.data?.pagination && (
                            <div className="flex flex-col gap-3 border-t border-gray-100 px-6 py-4 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400 sm:flex-row sm:items-center sm:justify-between">
                                <p>
                                    Page{' '}
                                    <span className="font-semibold text-gray-800 dark:text-white/90">
                                        {tasksMilestonesQuery.data.pagination.current_page}
                                    </span>{' '}
                                    of{' '}
                                    <span className="font-semibold text-gray-800 dark:text-white/90">
                                        {tasksMilestonesQuery.data.pagination.total_pages}
                                    </span>{' '}
                                    · {tasksMilestonesQuery.data.pagination.total_items} tasks
                                </p>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1"
                                        disabled={
                                            !tasksMilestonesQuery.data.pagination
                                                .has_previous_page ||
                                            tasksMilestonesQuery.isFetching
                                        }
                                        onClick={() =>
                                            setTasksPage((page) => Math.max(1, page - 1))
                                        }
                                    >
                                        <ChevronLeft className="h-3.5 w-3.5" />
                                        Previous
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="gap-1"
                                        disabled={
                                            !tasksMilestonesQuery.data.pagination.has_next_page ||
                                            tasksMilestonesQuery.isFetching
                                        }
                                        onClick={() => setTasksPage((page) => page + 1)}
                                    >
                                        Next
                                        <ChevronRight className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* ─── Upload File Modal ─────────────────────────────────────────────── */}
            <Modal
                isOpen={isUploadOpen}
                onClose={closeUploadModal}
                title="Upload File"
                description={`Add a single attachment to "${project.name}".`}
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={closeUploadModal}
                            disabled={uploadAttachmentMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={() => void handleUploadAttachment()}
                            isLoading={uploadAttachmentMutation.isPending}
                            disabled={!attachmentFile}
                        >
                            Save File
                        </Button>
                    </>
                }
            >
                <input
                    ref={attachmentInputRef}
                    type="file"
                    accept={ATTACHMENT_EXTENSIONS.join(',')}
                    className="hidden"
                    onChange={(event) => {
                        selectAttachmentFile(event.currentTarget.files?.[0]);
                        event.currentTarget.value = '';
                    }}
                />
                <button
                    type="button"
                    onClick={() => attachmentInputRef.current?.click()}
                    onDragOver={(event) => {
                        event.preventDefault();
                        setIsAttachmentDragging(true);
                    }}
                    onDragLeave={(event) => {
                        event.preventDefault();
                        setIsAttachmentDragging(false);
                    }}
                    onDrop={(event) => {
                        event.preventDefault();
                        setIsAttachmentDragging(false);
                        selectAttachmentFile(event.dataTransfer.files[0]);
                    }}
                    className={`flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
                        isAttachmentDragging
                            ? 'border-brand-500 bg-brand-50/60 dark:bg-brand-950/20'
                            : 'border-gray-300 hover:border-brand-400 hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-white/[0.02]'
                    }`}
                >
                    <UploadCloud className="h-8 w-8 text-brand-500" />
                    {attachmentFile ? (
                        <>
                            <span className="mt-3 break-all text-sm font-semibold text-gray-800 dark:text-white/90">
                                {attachmentFile.name}
                            </span>
                            <span className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                {formatFileSize(attachmentFile.size)} · Click or drop to replace
                            </span>
                        </>
                    ) : (
                        <>
                            <span className="mt-3 text-sm font-semibold text-gray-800 dark:text-white/90">
                                Choose a file or drag and drop
                            </span>
                            <span className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                Single file, maximum 10 MB
                            </span>
                        </>
                    )}
                </button>
                <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
                    Allowed: {ATTACHMENT_EXTENSIONS.join(', ')}
                </p>
                {attachmentFileError && (
                    <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
                        {attachmentFileError}
                    </p>
                )}
            </Modal>

            <ConfirmDialog
                isOpen={attachmentToDelete !== null}
                onClose={() => {
                    if (!deleteAttachmentMutation.isPending) setAttachmentToDelete(null);
                }}
                onConfirm={() => void handleDeleteAttachment()}
                title="Delete Project File"
                description={`Are you sure you want to delete "${attachmentToDelete?.file_name ?? ''}"? This action cannot be undone.`}
                isLoading={deleteAttachmentMutation.isPending}
            />

            <Modal
                isOpen={isProjectMemberModalOpen}
                onClose={() => {
                    if (
                        !createProjectMemberMutation.isPending &&
                        !updateProjectMemberMutation.isPending
                    ) {
                        setIsProjectMemberModalOpen(false);
                    }
                }}
                title={editingProjectMember ? 'Update Project Member' : 'Add Member'}
                description={`Manage who can collaborate on "${project.name}".`}
                size="md"
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => setIsProjectMemberModalOpen(false)}
                            disabled={
                                createProjectMemberMutation.isPending ||
                                updateProjectMemberMutation.isPending
                            }
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={() => void handleProjectMemberSubmit()}
                            disabled={!projectMemberUserId}
                            isLoading={
                                createProjectMemberMutation.isPending ||
                                updateProjectMemberMutation.isPending
                            }
                        >
                            {editingProjectMember ? 'Update Member' : 'Add Member'}
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <Input label="Project" value={project.name} readOnly />
                    <DropdownSearch
                        label="User"
                        placeholder="Select a user..."
                        searchPlaceholder="Search users..."
                        options={
                            editingProjectMember
                                ? editProjectMemberOptions
                                : addProjectMemberOptions
                        }
                        value={projectMemberUserId}
                        onChange={setProjectMemberUserId}
                        error={projectWorkspaceMembersQuery.error?.message}
                        emptyText={
                            editingProjectMember
                                ? 'No other users available'
                                : 'All users are already project members'
                        }
                        required
                        clearable={false}
                        disabled={
                            projectWorkspaceMembersQuery.isLoading || projectMembersQuery.isLoading
                        }
                    />
                    <DropdownSearch
                        label="Role (optional)"
                        placeholder="Select a role..."
                        searchPlaceholder="Search roles..."
                        options={projectRoleOptions}
                        value={projectMemberRoleId}
                        onChange={setProjectMemberRoleId}
                        error={projectRolesQuery.error?.message}
                        emptyText="No roles available"
                        disabled={projectRolesQuery.isLoading}
                    />
                </div>
            </Modal>

            <ConfirmDialog
                isOpen={deletingProjectMember !== null}
                onClose={() => {
                    if (!deleteProjectMemberMutation.isPending) {
                        setDeletingProjectMember(null);
                    }
                }}
                onConfirm={() => void handleDeleteProjectMember()}
                title="Remove Project Member"
                description={`Remove "${deletingProjectMember?.user?.name ?? 'this member'}" from "${project.name}"?`}
                confirmLabel="Remove Member"
                isLoading={deleteProjectMemberMutation.isPending}
            />

            <Modal
                isOpen={isCreateMilestoneOpen}
                onClose={() => {
                    if (!createMilestoneMutation.isPending && !isMilestoneSubmitting) {
                        setIsCreateMilestoneOpen(false);
                    }
                }}
                title="Create New Milestone"
                description={`Establish a new milestone phase under "${project.name}".`}
                size="lg"
                footer={
                    <>
                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => setIsCreateMilestoneOpen(false)}
                            disabled={createMilestoneMutation.isPending || isMilestoneSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="project-detail-milestone-form"
                            isLoading={createMilestoneMutation.isPending}
                            disabled={isMilestoneSubmitting}
                            className="bg-emerald-600 shadow-sm shadow-emerald-600/20 hover:bg-emerald-700 focus-visible:ring-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                        >
                            Create Milestone
                        </Button>
                    </>
                }
            >
                <form
                    id="project-detail-milestone-form"
                    onSubmit={handleMilestoneSubmit(handleCreateMilestone)}
                    className="space-y-4"
                >
                    <input type="hidden" {...registerMilestone('project_id')} value={id} />
                    <Input label="Associated Project" value={project.name} readOnly />
                    <Input
                        label="Milestone Title"
                        placeholder="e.g. Authentication and Role Access Permission"
                        required
                        error={milestoneErrors.title?.message}
                        {...registerMilestone('title')}
                    />
                    <Controller
                        name="status"
                        control={milestoneControl}
                        render={({ field }) => (
                            <DropdownSearch
                                label="Milestone Status"
                                placeholder="Select status..."
                                options={MILESTONE_STATUS_OPTIONS}
                                value={field.value || 'open'}
                                onChange={field.onChange}
                                error={milestoneErrors.status?.message}
                                clearable={false}
                            />
                        )}
                    />
                    <Controller
                        name="description"
                        control={milestoneControl}
                        render={({ field }) => (
                            <RichTextEditor
                                label="Description & Task Breakdown"
                                placeholder="Document scope, acceptance criteria, or task checklists..."
                                hint="Supports rich text formatting (bold, headings, bullet/numbered lists, links). File upload disabled."
                                value={field.value || ''}
                                onChange={field.onChange}
                                error={milestoneErrors.description?.message}
                                allowFileUpload={false}
                            />
                        )}
                    />
                </form>
            </Modal>

            <Modal
                isOpen={isCreateTaskOpen}
                onClose={() => {
                    if (!createTaskMutation.isPending) setIsCreateTaskOpen(false);
                }}
                title="Create New Task"
                description={`Add a task to "${project.name}".`}
                size="lg"
                footer={
                    <>
                        <Button
                            variant="outline"
                            type="button"
                            onClick={() => setIsCreateTaskOpen(false)}
                            disabled={createTaskMutation.isPending || isTaskSubmitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="project-detail-task-form"
                            isLoading={createTaskMutation.isPending}
                            disabled={isTaskSubmitting}
                        >
                            Create Task
                        </Button>
                    </>
                }
            >
                <form
                    id="project-detail-task-form"
                    onSubmit={handleTaskSubmit(handleCreateTask)}
                    className="space-y-4"
                >
                    <input type="hidden" {...registerTask('project_id')} value={id} />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Controller
                            name="milestone_id"
                            control={taskControl}
                            render={({ field }) => (
                                <DropdownSearch
                                    label="Milestone"
                                    required
                                    options={taskMilestoneOptions}
                                    value={field.value}
                                    onChange={field.onChange}
                                    placeholder="Select milestone"
                                    searchPlaceholder="Search milestone..."
                                    leadingIcon={<CheckSquare className="h-4 w-4" />}
                                    error={taskErrors.milestone_id?.message}
                                    disabled={milestonesQuery.isLoading}
                                />
                            )}
                        />
                        <Controller
                            name="task_type_id"
                            control={taskControl}
                            render={({ field }) => (
                                <DropdownSearch
                                    label="Task Type"
                                    required
                                    options={taskTypeOptions}
                                    value={field.value}
                                    onChange={field.onChange}
                                    placeholder="Select task type"
                                    searchPlaceholder="Search task type..."
                                    leadingIcon={<Tag className="h-4 w-4" />}
                                    error={taskErrors.task_type_id?.message}
                                    disabled={taskTypesQuery.isLoading}
                                />
                            )}
                        />
                        <Controller
                            name="task_status_id"
                            control={taskControl}
                            render={({ field }) => (
                                <DropdownSearch
                                    label="Task Status"
                                    required
                                    options={taskStatusOptions}
                                    value={field.value}
                                    onChange={field.onChange}
                                    placeholder="Select task status"
                                    searchPlaceholder="Search task status..."
                                    leadingIcon={<GitBranch className="h-4 w-4" />}
                                    error={taskErrors.task_status_id?.message}
                                    disabled={taskStatusesQuery.isLoading}
                                />
                            )}
                        />
                    </div>

                    {(milestonesQuery.isError ||
                        taskTypesQuery.isError ||
                        taskStatusesQuery.isError) && (
                        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                            Unable to load task form options.{' '}
                            {milestonesQuery.error?.message ??
                                taskTypesQuery.error?.message ??
                                taskStatusesQuery.error?.message}
                        </p>
                    )}

                    <Input
                        label="Task Title"
                        placeholder="e.g. Create Layout Login Web Page"
                        required
                        error={taskErrors.title?.message}
                        {...registerTask('title')}
                    />

                    <Textarea
                        label="Description"
                        placeholder="Describe task scope, acceptance criteria, or technical notes..."
                        rows={3}
                        error={taskErrors.description?.message}
                        {...registerTask('description')}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Select
                            label="Priority"
                            required
                            options={PRIORITY_OPTIONS}
                            error={taskErrors.priority?.message}
                            {...registerTask('priority')}
                        />
                        <Input
                            label="Estimated Hours"
                            type="number"
                            step="0.5"
                            min="0"
                            placeholder="e.g. 4"
                            error={taskErrors.estimated_hours?.message}
                            {...registerTask('estimated_hours')}
                        />
                        <Input
                            label="Start Date"
                            type="date"
                            required
                            error={taskErrors.start_date?.message}
                            {...registerTask('start_date')}
                        />
                        <Input
                            label="End Date"
                            type="date"
                            required
                            error={taskErrors.end_date?.message}
                            {...registerTask('end_date')}
                        />
                        <Input
                            label="MoM Number"
                            placeholder="e.g. DIR/001/002/2026"
                            error={taskErrors.mom_number?.message}
                            {...registerTask('mom_number')}
                        />
                        <Input
                            label="MoM Date"
                            type="date"
                            error={taskErrors.mom_date?.message}
                            {...registerTask('mom_date')}
                        />
                    </div>
                </form>
            </Modal>

            {/* ─── Edit Project Modal ────────────────────────────────────────────── */}
            <Modal
                isOpen={isEditOpen}
                onClose={() => !isSubmitting && setIsEditOpen(false)}
                title="Edit Project"
                description="Update project details, scope, and target timeframe."
                size="lg"
            >
                <form onSubmit={handleSubmit(handleEditSubmit)} className="space-y-4">
                    <Input
                        label="Project Name"
                        placeholder="e.g. Develop Project Monitoring IT"
                        required
                        error={errors.name?.message}
                        {...register('name')}
                    />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Controller
                            name="workspace_id"
                            control={control}
                            render={({ field }) => (
                                <DropdownSearch
                                    label="Workspace"
                                    required
                                    placeholder="Select workspace..."
                                    searchPlaceholder="Search workspace..."
                                    options={workspaceOptions}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.workspace_id?.message}
                                    clearable={false}
                                />
                            )}
                        />

                        <Controller
                            name="project_type_id"
                            control={control}
                            render={({ field }) => (
                                <DropdownSearch
                                    label="Project Type"
                                    required
                                    placeholder="Select project type..."
                                    searchPlaceholder="Search project type..."
                                    options={typeOptions}
                                    value={field.value}
                                    onChange={field.onChange}
                                    error={errors.project_type_id?.message}
                                    clearable={false}
                                />
                            )}
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="sm:col-span-1">
                            <Controller
                                name="project_status_id"
                                control={control}
                                render={({ field }) => (
                                    <DropdownSearch
                                        label="Project Status"
                                        required
                                        placeholder="Select status..."
                                        searchPlaceholder="Search status..."
                                        options={statusOptions}
                                        value={field.value}
                                        onChange={field.onChange}
                                        error={errors.project_status_id?.message}
                                        clearable={false}
                                    />
                                )}
                            />
                        </div>

                        <div className="sm:col-span-1">
                            <Input
                                label="Start Date"
                                type="date"
                                required
                                error={errors.start_date?.message}
                                {...register('start_date')}
                            />
                        </div>

                        <div className="sm:col-span-1">
                            <Input
                                label="End Date"
                                type="date"
                                required
                                error={errors.end_date?.message}
                                {...register('end_date')}
                            />
                        </div>
                    </div>

                    <Textarea
                        label="Description"
                        rows={3}
                        placeholder="Provide context or sprint deliverables..."
                        error={errors.description?.message}
                        {...register('description')}
                    />

                    <div className="flex items-center justify-end gap-2.5 pt-3">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={isSubmitting}
                            onClick={() => setIsEditOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" isLoading={isSubmitting}>
                            Save Changes
                        </Button>
                    </div>
                </form>
            </Modal>

            {/* ─── Change Status Modal (REFINED DESIGN) ───────────────────────────── */}
            <Modal
                isOpen={isChangeStatusOpen}
                onClose={() => !changeStatusMutation.isPending && setIsChangeStatusOpen(false)}
                title="Change Project Status"
                description="Select the new lifecycle status for this project."
                size="md"
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => setIsChangeStatusOpen(false)}
                            disabled={changeStatusMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleQuickStatusSubmit}
                            disabled={!selectedStatusId || selectedStatusId === currentStatusId}
                            isLoading={changeStatusMutation.isPending}
                        >
                            Update Status
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    {/* Transition Comparison Banner */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-white/[0.02]">
                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                Current Status
                            </p>
                            <div className="mt-1">
                                <StatusBadge
                                    name={project.project_status?.name ?? 'Unknown'}
                                    colorCode={project.project_status?.color_code}
                                />
                            </div>
                        </div>

                        <ArrowRight className="h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500" />

                        <div className="min-w-0 text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                Target Status
                            </p>
                            <div className="mt-1 flex justify-end">
                                {selectedStatusItem ? (
                                    <StatusBadge
                                        name={selectedStatusItem.name}
                                        colorCode={selectedStatusItem.color_code}
                                    />
                                ) : (
                                    <span className="text-xs italic text-gray-400 dark:text-gray-500">
                                        None selected
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Search Box if list is long */}
                    {(statusesQuery.data?.items?.length ?? 0) > 4 && (
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={statusSearch}
                                onChange={(e) => setStatusSearch(e.target.value)}
                                placeholder="Search status..."
                                className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-xs text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-800 dark:bg-gray-900 dark:text-white dark:placeholder:text-gray-500"
                            />
                        </div>
                    )}

                    {/* Selectable Status Cards */}
                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                        {filteredStatuses.length === 0 ? (
                            <div className="p-6 text-center text-xs text-gray-400 dark:text-gray-500">
                                No status matching "{statusSearch}"
                            </div>
                        ) : (
                            filteredStatuses.map((st) => {
                                const isSelected = selectedStatusId === st.id;
                                const isCurrent = currentStatusId === st.id;
                                const color = st.color_code || '#6366f1';

                                return (
                                    <button
                                        key={st.id}
                                        type="button"
                                        onClick={() => setSelectedStatusId(st.id)}
                                        className={cn(
                                            'group flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all duration-150 cursor-pointer',
                                            isSelected
                                                ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-500/20 dark:border-brand-500 dark:bg-brand-950/40'
                                                : 'border-gray-200/80 bg-white hover:border-gray-300 hover:bg-gray-50/60 dark:border-gray-800 dark:bg-gray-900/60 dark:hover:border-gray-700 dark:hover:bg-white/[0.03]',
                                        )}
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span
                                                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border shadow-2xs"
                                                style={{
                                                    backgroundColor: `${color}18`,
                                                    borderColor: `${color}40`,
                                                    color: color,
                                                }}
                                            >
                                                <GitBranch className="h-4 w-4" />
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-xs text-gray-900 dark:text-white">
                                                        {st.name}
                                                    </span>
                                                    {isCurrent && (
                                                        <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                                                            Current
                                                        </span>
                                                    )}
                                                </div>
                                                {st.description ? (
                                                    <p className="mt-0.5 line-clamp-1 text-[11px] text-gray-500 dark:text-gray-400">
                                                        {st.description}
                                                    </p>
                                                ) : (
                                                    st.sequence_order !== undefined && (
                                                        <p className="mt-0.5 text-[11px] text-gray-400 dark:text-gray-500">
                                                            Lifecycle Step #{st.sequence_order}
                                                        </p>
                                                    )
                                                )}
                                            </div>
                                        </div>

                                        <div className="shrink-0 pl-2">
                                            <span
                                                className={cn(
                                                    'flex h-5 w-5 items-center justify-center rounded-full border transition-all',
                                                    isSelected
                                                        ? 'border-brand-600 bg-brand-600 text-white dark:border-brand-500 dark:bg-brand-500'
                                                        : 'border-gray-300 bg-transparent text-transparent group-hover:border-gray-400 dark:border-gray-700',
                                                )}
                                            >
                                                <Check className="h-3 w-3 stroke-[3]" />
                                            </span>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            </Modal>

            {/* ─── Change Type Modal (REFINED DESIGN) ─────────────────────────────── */}
            <Modal
                isOpen={isChangeTypeOpen}
                onClose={() => !changeTypeMutation.isPending && setIsChangeTypeOpen(false)}
                title="Change Project Type"
                description="Select the classification type for this project."
                size="md"
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => setIsChangeTypeOpen(false)}
                            disabled={changeTypeMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleQuickTypeSubmit}
                            disabled={!selectedTypeId || selectedTypeId === currentTypeId}
                            isLoading={changeTypeMutation.isPending}
                        >
                            Update Type
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    {/* Transition Comparison Banner */}
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/70 p-3.5 dark:border-gray-800 dark:bg-white/[0.02]">
                        <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                Current Type
                            </p>
                            <div className="mt-1">
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:border-indigo-800/80 dark:bg-indigo-950/40 dark:text-indigo-300">
                                    <Tag className="h-3 w-3" />
                                    <span>{project.project_type?.name ?? 'Not classified'}</span>
                                </span>
                            </div>
                        </div>

                        <ArrowRight className="h-4 w-4 shrink-0 text-gray-400 dark:text-gray-500" />

                        <div className="min-w-0 text-right">
                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500">
                                Target Type
                            </p>
                            <div className="mt-1 flex justify-end">
                                {selectedTypeItem ? (
                                    <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:border-indigo-800/80 dark:bg-indigo-950/40 dark:text-indigo-300">
                                        <Tag className="h-3 w-3" />
                                        <span>{selectedTypeItem.name}</span>
                                    </span>
                                ) : (
                                    <span className="text-xs italic text-gray-400 dark:text-gray-500">
                                        None selected
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Search Box if list is long */}
                    {(typesQuery.data?.items?.length ?? 0) > 4 && (
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={typeSearch}
                                onChange={(e) => setTypeSearch(e.target.value)}
                                placeholder="Search type..."
                                className="h-9 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-xs text-gray-800 placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-500/10 dark:border-gray-800 dark:bg-gray-900 dark:text-white dark:placeholder:text-gray-500"
                            />
                        </div>
                    )}

                    {/* Selectable Type Cards */}
                    <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                        {filteredTypes.length === 0 ? (
                            <div className="p-6 text-center text-xs text-gray-400 dark:text-gray-500">
                                No type matching "{typeSearch}"
                            </div>
                        ) : (
                            filteredTypes.map((t) => {
                                const isSelected = selectedTypeId === t.id;
                                const isCurrent = currentTypeId === t.id;

                                return (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setSelectedTypeId(t.id)}
                                        className={cn(
                                            'group flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all duration-150 cursor-pointer',
                                            isSelected
                                                ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20 dark:border-indigo-500 dark:bg-indigo-950/40'
                                                : 'border-gray-200/80 bg-white hover:border-gray-300 hover:bg-gray-50/60 dark:border-gray-800 dark:bg-gray-900/60 dark:hover:border-gray-700 dark:hover:bg-white/[0.03]',
                                        )}
                                    >
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-200/80 bg-indigo-50/80 text-indigo-700 shadow-2xs dark:border-indigo-800/80 dark:bg-indigo-950/40 dark:text-indigo-300">
                                                <Tag className="h-4 w-4" />
                                            </span>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-xs text-gray-900 dark:text-white">
                                                        {t.name}
                                                    </span>
                                                    {isCurrent && (
                                                        <span className="rounded-md bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                                                            Current
                                                        </span>
                                                    )}
                                                </div>
                                                {t.description && (
                                                    <p className="mt-0.5 line-clamp-1 text-[11px] text-gray-500 dark:text-gray-400">
                                                        {t.description}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="shrink-0 pl-2">
                                            <span
                                                className={cn(
                                                    'flex h-5 w-5 items-center justify-center rounded-full border transition-all',
                                                    isSelected
                                                        ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                                                        : 'border-gray-300 bg-transparent text-transparent group-hover:border-gray-400 dark:border-gray-700',
                                                )}
                                            >
                                                <Check className="h-3 w-3 stroke-[3]" />
                                            </span>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                </div>
            </Modal>

            {/* ─── Delete Confirmation Dialog (NO ID IN DIALOG) ───────────────────── */}
            <ConfirmDialog
                isOpen={isDeleteOpen}
                onClose={() => setIsDeleteOpen(false)}
                onConfirm={handleDelete}
                title="Delete Project"
                description={`Are you sure you want to permanently delete "${project.name}"? This action cannot be undone.`}
                confirmLabel="Delete Project"
                isLoading={deleteMutation.isPending}
            />
        </div>
    );
}
