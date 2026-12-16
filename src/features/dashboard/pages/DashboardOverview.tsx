import { useState, type CSSProperties, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
    Activity,
    AlertTriangle,
    BriefcaseBusiness,
    CalendarDays,
    CheckCircle2,
    CircleHelp,
    Clock3,
    ListTodo,
    Users,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { ROUTE_PATH_LIST } from '@/shared/constants';
import { useAppSelector } from '@/store/hooks';
import {
    dashboardApi,
    type DashboardDueFilter,
    type ProjectManagerDashboard,
} from '../api';

const cardClass =
    'rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03] sm:p-5';
const mutedClass = 'text-gray-500 dark:text-gray-400';
const numberFormat = new Intl.NumberFormat('en-US');
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

function formatDate(value: string | null | undefined): string {
    if (!value) return 'No date';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'No date' : dateFormat.format(date);
}

function formatPercent(value: number): string {
    return `${Math.round(Number.isFinite(value) ? value : 0)}%`;
}

function DashboardPage({ operational = false }: { operational?: boolean }) {
    const user = useAppSelector((state) => state.auth.user);
    const workspaces = user?.workspaces ?? [];
    const [selectedWorkspaceId, setSelectedWorkspaceId] = useState('');
    const [selectedProjectId, setSelectedProjectId] = useState('');
    const [dueFilter, setDueFilter] = useState<DashboardDueFilter>('all');
    const [statusFilter, setStatusFilter] = useState('');

    const workspaceId = workspaces.some((workspace) => workspace.id === selectedWorkspaceId)
        ? selectedWorkspaceId
        : (workspaces[0]?.id ?? '');
    const workspace = workspaces.find((item) => item.id === workspaceId);
    const projects = workspace?.projects ?? [];
    const projectId = projects.some((project) => project.id === selectedProjectId)
        ? selectedProjectId
        : (projects[0]?.id ?? '');

    const executiveQuery = dashboardApi.query.useExecutive(workspaceId);
    const projectQuery = dashboardApi.query.useProjectManager(projectId);
    const memberQuery = dashboardApi.query.useWorkMembers({
        workspaceId,
        statusId: statusFilter,
        dueFilter,
    });

    const selectors = (
        <div className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="dashboard-workspace">
                Workspace
            </label>
            <select
                id="dashboard-workspace"
                value={workspaceId}
                onChange={(event) => {
                    setSelectedWorkspaceId(event.target.value);
                    setSelectedProjectId('');
                }}
                disabled={!workspaces.length}
                className="h-9 min-w-44 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
            >
                {workspaces.length ? (
                    workspaces.map((item) => (
                        <option key={item.id} value={item.id}>
                            {item.name}
                        </option>
                    ))
                ) : (
                    <option value="">No workspace access</option>
                )}
            </select>
            <label className="sr-only" htmlFor="dashboard-project">
                Project
            </label>
            <select
                id="dashboard-project"
                value={projectId}
                onChange={(event) => setSelectedProjectId(event.target.value)}
                disabled={!projects.length}
                className="h-9 min-w-44 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
            >
                {projects.length ? (
                    projects.map((item) => (
                        <option key={item.id} value={item.id}>
                            {item.key} · {item.name}
                        </option>
                    ))
                ) : (
                    <option value="">No project access</option>
                )}
            </select>
        </div>
    );

    return (
        <main className="animate-page-enter space-y-5">
            <PageHeader
                title={operational ? 'Dashboard Operational Focus' : 'Dashboard Environment Level'}
                description={
                    operational
                        ? 'Delivery health, team capacity, and the work that needs attention next.'
                        : 'A workspace-wide view of portfolio health, project execution, and member priorities.'
                }
                actions={selectors}
            />

            <nav
                aria-label="Dashboard views"
                className="flex gap-1 border-b border-gray-200 dark:border-gray-800"
            >
                <NavLink
                    end
                    to={`/${ROUTE_PATH_LIST.OVERVIEW.DASHBOARD}`}
                    className={({ isActive }) =>
                        `-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'border-emerald-600 text-gray-950 dark:text-white' : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`
                    }
                >
                    Environment Level
                </NavLink>
                <NavLink
                    to={`/${ROUTE_PATH_LIST.OVERVIEW.DASHBOARD_OPERATIONAL}`}
                    className={({ isActive }) =>
                        `-mb-px border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'border-emerald-600 text-gray-950 dark:text-white' : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'}`
                    }
                >
                    Operational Focus
                </NavLink>
            </nav>

            {operational ? (
                <div className="space-y-8">
                    {projectId ? (
                        <ProjectBoard query={projectQuery} />
                    ) : (
                        <AccessState
                            title="Project dashboard unavailable"
                            message="Join a workspace with project access to view project delivery and member workload."
                        />
                    )}
                    <MemberBoard
                        query={memberQuery}
                        dueFilter={dueFilter}
                        onDueFilterChange={setDueFilter}
                        statusFilter={statusFilter}
                        onStatusFilterChange={setStatusFilter}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-12 items-start gap-5 xl:gap-6">
                    <div className="col-span-12">
                        {workspaceId ? (
                            <ExecutiveBoard query={executiveQuery} />
                        ) : (
                            <AccessState
                                title="Workspace portfolio unavailable"
                                message="Join a workspace to view its portfolio health and project progress. Your personal work remains available below."
                            />
                        )}
                    </div>
                    <div className="col-span-12 xl:col-span-6">
                        {projectId ? (
                            <ProjectBoard query={projectQuery} compact />
                        ) : (
                            <AccessState
                                title="Project dashboard unavailable"
                                message="Join a workspace with project access to view delivery progress and member workload."
                            />
                        )}
                    </div>
                    <div className="col-span-12 xl:col-span-6">
                        <MemberBoard
                            query={memberQuery}
                            dueFilter={dueFilter}
                            onDueFilterChange={setDueFilter}
                            statusFilter={statusFilter}
                            onStatusFilterChange={setStatusFilter}
                            compact
                        />
                    </div>
                </div>
            )}
        </main>
    );
}

function BoardHeading({
    eyebrow,
    title,
    detail,
    icon,
}: {
    eyebrow: string;
    title: string;
    detail: string;
    icon: ReactNode;
}) {
    return (
        <div className="mb-4 flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
                {icon}
            </div>
            <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-300">
                    {eyebrow}
                </p>
                <h2
                    id={`${title.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}-heading`}
                    className="mt-0.5 font-display text-lg font-semibold text-gray-950 dark:text-white"
                >
                    {title}
                </h2>
                <p className={`mt-0.5 text-sm ${mutedClass}`}>{detail}</p>
            </div>
        </div>
    );
}

function Kpi({
    label,
    value,
    detail,
    tone = 'neutral',
    icon,
}: {
    label: string;
    value: string | number;
    detail: string;
    tone?: 'neutral' | 'good' | 'warning' | 'danger';
    icon: ReactNode;
}) {
    const tones = {
        neutral: 'text-gray-700 dark:text-gray-200',
        good: 'text-emerald-700 dark:text-emerald-300',
        warning: 'text-amber-700 dark:text-amber-300',
        danger: 'text-rose-700 dark:text-rose-300',
    };
    return (
        <div className={cardClass}>
            <div className="flex items-center justify-between gap-3">
                <span className={`text-xs font-medium ${mutedClass}`}>{label}</span>
                <span className={tones[tone]}>{icon}</span>
            </div>
            <p className={`mt-3 font-display text-2xl font-semibold tabular-nums ${tones[tone]}`}>
                {value}
            </p>
            <p className={`mt-1 text-xs ${mutedClass}`}>{detail}</p>
        </div>
    );
}

function ExecutiveBoard({ query }: { query: ReturnType<typeof dashboardApi.query.useExecutive> }) {
    if (query.isPending) return <BoardSkeleton title="Executive / Portfolio" />;
    if (query.isError)
        return <QueryError title="Executive / Portfolio" message={query.error.message} />;
    const data = query.data;
    if (!data)
        return (
            <EmptyState
                title="Portfolio is unavailable"
                message="No executive dashboard data was returned."
            />
        );

    const health = data.kpis.health_percentage;
    const projects = data.visualizations.project_progress;
    return (
        <section aria-labelledby="executive-heading" className="space-y-4">
            <BoardHeading
                eyebrow="Board 01 · Workspace"
                title="Executive / Portfolio"
                detail="Portfolio health, delivery progress, and overdue milestones."
                icon={<BriefcaseBusiness className="h-4 w-4" />}
            />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <Kpi
                    label="Active projects"
                    value={numberFormat.format(data.kpis.total_active_projects)}
                    detail={`${formatPercent(health.on_track)} on track`}
                    tone="good"
                    icon={<BriefcaseBusiness className="h-4 w-4" />}
                />
                <Kpi
                    label="At risk / delayed"
                    value={numberFormat.format(
                        data.kpis.health_counts.at_risk + data.kpis.health_counts.delayed,
                    )}
                    detail={`${formatPercent(health.at_risk)} at risk · ${formatPercent(health.delayed)} delayed`}
                    tone={data.kpis.health_counts.delayed ? 'danger' : 'warning'}
                    icon={<AlertTriangle className="h-4 w-4" />}
                />
                <Kpi
                    label="Milestones completed"
                    value={numberFormat.format(data.kpis.total_completed_milestones)}
                    detail="Across this workspace"
                    tone="good"
                    icon={<CheckCircle2 className="h-4 w-4" />}
                />
                <Kpi
                    label="Active members"
                    value={numberFormat.format(data.kpis.active_members_per_workspace)}
                    detail="Workspace members"
                    icon={<Users className="h-4 w-4" />}
                />
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
                <div className={`${cardClass} xl:col-span-3`}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                Project delivery
                            </h3>
                            <p className={`mt-1 text-xs ${mutedClass}`}>
                                Progress weighted by completed tasks and milestones
                            </p>
                        </div>
                        <span className="text-xs tabular-nums text-gray-500">
                            {projects.length} projects
                        </span>
                    </div>
                    {projects.length ? (
                        <div className="space-y-4">
                            {projects.slice(0, 6).map((project) => (
                                <div key={project.project_id}>
                                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                                        <span className="min-w-0 truncate font-medium text-gray-800 dark:text-gray-200">
                                            {project.project_key}{' '}
                                            <span className="font-normal text-gray-500">
                                                {project.project_name}
                                            </span>
                                        </span>
                                        <span className="shrink-0 tabular-nums text-gray-600 dark:text-gray-300">
                                            {formatPercent(project.progress_percentage)}
                                        </span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                                        <div
                                            className={`h-full rounded-full transition-[width] duration-500 ${healthColor(project.health_status)}`}
                                            style={{
                                                width: `${Math.min(100, Math.max(0, project.progress_percentage))}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <EmptyInline message="No active projects in this workspace." />
                    )}
                    <div className="mt-5 border-t border-gray-100 pt-4 dark:border-gray-800">
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                            Project status
                        </h4>
                        {data.visualizations.project_status_breakdown.length ? (
                            <div className="flex flex-wrap gap-x-5 gap-y-2">
                                {data.visualizations.project_status_breakdown.map((status) => (
                                    <div
                                        key={status.status_id ?? status.status_name}
                                        className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300"
                                    >
                                        <span
                                            className="h-2 w-2 rounded-full"
                                            style={{
                                                backgroundColor: status.color_code || '#94a3b8',
                                            }}
                                        />
                                        {status.status_name}
                                        <span className="font-semibold tabular-nums">
                                            {status.count}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <EmptyInline message="No status breakdown available." />
                        )}
                    </div>
                </div>

                <div className={`${cardClass} xl:col-span-2`}>
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                        Overdue milestones
                    </h3>
                    <p className={`mt-1 text-xs ${mutedClass}`}>
                        Milestones with outstanding tasks past due
                    </p>
                    {data.visualizations.projects_with_overdue_milestones.length ? (
                        <div className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
                            {data.visualizations.projects_with_overdue_milestones
                                .slice(0, 5)
                                .map((item) => (
                                    <div
                                        key={item.milestone_id}
                                        className="flex items-start justify-between gap-3 py-3"
                                    >
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-medium text-gray-800 dark:text-gray-200">
                                                {item.milestone_title}
                                            </p>
                                            <p className={`mt-1 truncate text-xs ${mutedClass}`}>
                                                {item.project_key} · {item.project_name}
                                            </p>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
                                                {item.overdue_tasks_count} overdue
                                            </p>
                                            <p className={`mt-1 text-xs ${mutedClass}`}>
                                                {formatDate(item.nearest_due_date)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    ) : (
                        <EmptyInline message="No overdue milestones. Nice and quiet." />
                    )}
                </div>
            </div>
        </section>
    );
}

function ProjectBoard({
    query,
    compact = false,
}: {
    query: ReturnType<typeof dashboardApi.query.useProjectManager>;
    compact?: boolean;
}) {
    if (query.isPending) return <BoardSkeleton title="Project Manager" />;
    if (query.isError) return <QueryError title="Project Manager" message={query.error.message} />;
    const data = query.data;
    if (!data)
        return (
            <EmptyState
                title="Project Manager"
                message="Choose a project you can access to see its execution dashboard."
            />
        );

    const totalByStatus = data.visualizations.task_status_distribution.reduce(
        (sum, item) => sum + item.task_count,
        0,
    );
    const workloadMembers = data.visualizations.member_workload_table;
    const workloadMax = workloadMembers.reduce((max, member) => {
        const scheduled = Number(member.scheduled_hours);
        const estimated = Number(member.estimated_hours);
        return Math.max(
            max,
            Number.isFinite(scheduled) ? scheduled : 0,
            Number.isFinite(estimated) ? estimated : 0,
        );
    }, 1);
    const timeline = data.visualizations.milestone_timeline;
    const dates = timeline
        .flatMap((item) => [item.start_date, item.end_date])
        .filter((item): item is string => Boolean(item))
        .map((item) => new Date(item).getTime())
        .filter(Number.isFinite);
    const earliest = dates.length ? Math.min(...dates) : 0;
    const latest = dates.length ? Math.max(...dates) : 0;

    return (
        <section aria-labelledby="project-heading" className="space-y-4">
            <BoardHeading
                eyebrow="Board 02 · Project"
                title="Project Manager"
                detail={`${data.project.key} · ${data.project.name}`}
                icon={<ListTodo className="h-4 w-4" />}
            />
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Kpi
                    label="Task completion"
                    value={formatPercent(data.kpis.task_completion_rate)}
                    detail={`${data.kpis.completed_tasks} of ${data.kpis.total_tasks} tasks`}
                    tone="good"
                    icon={<CheckCircle2 className="h-4 w-4" />}
                />
                <Kpi
                    label="Milestone completion"
                    value={formatPercent(data.kpis.milestone_completion_rate)}
                    detail={`${data.kpis.completed_milestones} of ${data.kpis.total_milestones} milestones`}
                    tone="good"
                    icon={<CheckCircle2 className="h-4 w-4" />}
                />
                <Kpi
                    label="Overdue tasks"
                    value={numberFormat.format(data.kpis.overdue_tasks)}
                    detail="Open tasks past due"
                    tone={data.kpis.overdue_tasks ? 'danger' : 'neutral'}
                    icon={<Clock3 className="h-4 w-4" />}
                />
                <Kpi
                    label="Unassigned tasks"
                    value={numberFormat.format(data.kpis.unassigned_tasks)}
                    detail="Need an owner"
                    tone={data.kpis.unassigned_tasks ? 'warning' : 'neutral'}
                    icon={<CircleHelp className="h-4 w-4" />}
                />
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className={cardClass}>
                    <div className="mb-4">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                            Milestone timeline
                        </h3>
                        <p className={`mt-1 text-xs ${mutedClass}`}>
                            Task completion within each milestone
                        </p>
                    </div>
                    {timeline.length ? (
                        <div className="space-y-4">
                            {timeline.slice(0, compact ? 4 : 8).map((item) => {
                                const start = item.start_date
                                    ? new Date(item.start_date).getTime()
                                    : earliest;
                                const end = item.end_date
                                    ? new Date(item.end_date).getTime()
                                    : latest;
                                const range = Math.max(1, latest - earliest);
                                const left =
                                    dates.length > 1
                                        ? Math.max(0, ((start - earliest) / range) * 100)
                                        : 0;
                                const width =
                                    dates.length > 1
                                        ? Math.max(8, ((end - start) / range) * 100)
                                        : 100;
                                const style: CSSProperties = {
                                    left: `${left}%`,
                                    width: `${Math.min(width, 100 - left)}%`,
                                };
                                const completion = item.total_tasks
                                    ? (item.completed_tasks / item.total_tasks) * 100
                                    : 0;
                                return (
                                    <div key={item.milestone_id}>
                                        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                                            <span className="truncate font-medium text-gray-800 dark:text-gray-200">
                                                {item.title}
                                            </span>
                                            <span className={`shrink-0 ${mutedClass}`}>
                                                {formatDate(item.start_date)} –{' '}
                                                {formatDate(item.end_date)}
                                            </span>
                                        </div>
                                        <div className="relative h-3 rounded-full bg-gray-100 dark:bg-gray-800">
                                            <div
                                                className="absolute top-0 h-3 overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950"
                                                style={style}
                                            >
                                                <div
                                                    className="h-full bg-emerald-600 transition-[width] duration-500 dark:bg-emerald-400"
                                                    style={{ width: `${completion}%` }}
                                                />
                                            </div>
                                        </div>
                                        <p className={`mt-1 text-[11px] ${mutedClass}`}>
                                            {item.completed_tasks}/{item.total_tasks} tasks complete
                                            · {item.status || 'Unspecified'}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <EmptyInline message="No milestones available for this project." />
                    )}
                </div>

                <div className={cardClass}>
                    <div className="mb-4">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                            Task distribution
                        </h3>
                        <p className={`mt-1 text-xs ${mutedClass}`}>
                            {numberFormat.format(totalByStatus)} tasks grouped by workflow stage
                        </p>
                    </div>
                    {data.visualizations.task_status_distribution.length ? (
                        <div className="space-y-4">
                            {data.visualizations.task_status_distribution.map((item) => (
                                <div key={item.status_id}>
                                    <div className="mb-1.5 flex justify-between gap-3 text-xs">
                                        <span className="font-medium text-gray-700 dark:text-gray-200">
                                            {item.status_name}
                                        </span>
                                        <span className={mutedClass}>{item.task_count}</span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                                        <div
                                            className="h-full rounded-full transition-[width] duration-500"
                                            style={{
                                                width: `${totalByStatus ? (item.task_count / totalByStatus) * 100 : 0}%`,
                                                backgroundColor: item.color_code || '#10b981',
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <EmptyInline message="No task status data available." />
                    )}
                </div>
            </div>

            <WorkloadChart members={workloadMembers} compact={compact} maxHours={workloadMax} />

            <div className={cardClass}>
                <div className="mb-3">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                        Member workload
                    </h3>
                    <p className={`mt-1 text-xs ${mutedClass}`}>
                        Assigned tasks, overdue work, and scheduled hours
                    </p>
                </div>
                {data.visualizations.member_workload_table.length ? (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-155 text-left text-xs">
                            <thead className="border-b border-gray-100 text-gray-500 dark:border-gray-800 dark:text-gray-400">
                                <tr>
                                    <th className="py-2 pr-4 font-medium">Member</th>
                                    <th className="py-2 px-3 font-medium">Assigned</th>
                                    <th className="py-2 px-3 font-medium">Active</th>
                                    <th className="py-2 px-3 font-medium">Overdue</th>
                                    <th className="py-2 pl-3 font-medium">Scheduled hours</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                {data.visualizations.member_workload_table.map((member) => (
                                    <tr
                                        key={member.user_id}
                                        className="transition-colors hover:bg-gray-50 dark:hover:bg-white/3"
                                    >
                                        <td className="py-3 pr-4 font-medium text-gray-800 dark:text-gray-200">
                                            {member.name}
                                            {member.person_in_charge ? (
                                                <span className="ml-2 text-[10px] font-normal text-emerald-700 dark:text-emerald-300">
                                                    Lead
                                                </span>
                                            ) : null}
                                        </td>
                                        <td className="px-3 py-3 tabular-nums">
                                            {member.assigned_tasks}
                                        </td>
                                        <td className="px-3 py-3 tabular-nums">
                                            {member.active_tasks}
                                        </td>
                                        <td
                                            className={`px-3 py-3 tabular-nums ${member.overdue_tasks ? 'font-semibold text-rose-700 dark:text-rose-300' : ''}`}
                                        >
                                            {member.overdue_tasks}
                                        </td>
                                        <td className="pl-3 py-3 tabular-nums">
                                            {Number(member.scheduled_hours).toFixed(1)} h
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <EmptyInline message="No member workload data available." />
                )}
            </div>
        </section>
    );
}

function WorkloadChart({
    members,
    compact,
    maxHours,
}: {
    members: ProjectManagerDashboard['visualizations']['member_workload_table'];
    compact: boolean;
    maxHours: number;
}) {
    const visibleMembers = members.slice(0, compact ? 4 : 8);

    return (
        <div className={cardClass}>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                        Workload by member
                    </h3>
                    <p className={`mt-1 text-xs ${mutedClass}`}>
                        Scheduled hours compared with estimated hours
                    </p>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Scheduled
                    </span>
                    <span className="flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-indigo-400" />
                        Estimated
                    </span>
                </div>
            </div>
            {visibleMembers.length ? (
                <ul className="space-y-4" aria-label="Member workload in hours">
                    {visibleMembers.map((member) => {
                        const rawScheduled = Number(member.scheduled_hours);
                        const rawEstimated = Number(member.estimated_hours);
                        const scheduled = Math.max(
                            0,
                            Number.isFinite(rawScheduled) ? rawScheduled : 0,
                        );
                        const estimated = Math.max(
                            0,
                            Number.isFinite(rawEstimated) ? rawEstimated : 0,
                        );

                        return (
                            <li
                                key={member.user_id}
                                className="grid grid-cols-[minmax(5rem,8rem)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5"
                            >
                                <span className="row-span-2 truncate text-xs font-medium text-gray-700 dark:text-gray-200">
                                    {member.name}
                                </span>
                                <div className="col-start-2 row-span-2 space-y-1.5">
                                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                                        <div
                                            className="h-full rounded-full bg-emerald-500 transition-[width] duration-500"
                                            style={{
                                                width: `${(scheduled / maxHours) * 100}%`,
                                            }}
                                        />
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                                        <div
                                            className="h-full rounded-full bg-indigo-400 transition-[width] duration-500"
                                            style={{
                                                width: `${(estimated / maxHours) * 100}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                                <span className="row-span-2 text-right text-[11px] tabular-nums text-gray-500 dark:text-gray-400">
                                    {scheduled.toFixed(1)} / {estimated.toFixed(1)} h
                                </span>
                            </li>
                        );
                    })}
                </ul>
            ) : (
                <EmptyInline message="No member workload data available." />
            )}
        </div>
    );
}

function MemberBoard({
    query,
    dueFilter,
    onDueFilterChange,
    statusFilter,
    onStatusFilterChange,
    compact = false,
}: {
    query: ReturnType<typeof dashboardApi.query.useWorkMembers>;
    dueFilter: DashboardDueFilter;
    onDueFilterChange: (value: DashboardDueFilter) => void;
    statusFilter: string;
    onStatusFilterChange: (value: string) => void;
    compact?: boolean;
}) {
    if (query.isPending) return <BoardSkeleton title="My Work" />;
    if (query.isError) return <QueryError title="My Work" message={query.error.message} />;
    const data = query.data;
    if (!data)
        return <EmptyState title="My Work" message="Your personal priorities will appear here." />;

    const tasks = data.visualizations.prioritized_tasks;
    const statuses = Array.from(
        new Map(
            tasks.filter((task) => task.status.id).map((task) => [task.status.id, task.status]),
        ).values(),
    );
    const dueFilters: Array<{ value: DashboardDueFilter; label: string }> = [
        { value: 'all', label: 'All' },
        { value: 'today', label: 'Today' },
        { value: 'this_week', label: 'This week' },
        { value: 'overdue', label: 'Overdue' },
    ];

    return (
        <section aria-labelledby="member-heading" className="space-y-4">
            <BoardHeading
                eyebrow="Board 03 · Member"
                title="My Work"
                detail="Your due dates, active projects, and next priorities."
                icon={<Activity className="h-4 w-4" />}
            />
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Kpi
                    label="Due today"
                    value={numberFormat.format(data.kpis.due_today_tasks)}
                    detail="Tasks to move today"
                    tone={data.kpis.due_today_tasks ? 'warning' : 'good'}
                    icon={<CalendarDays className="h-4 w-4" />}
                />
                <Kpi
                    label="Due this week"
                    value={numberFormat.format(data.kpis.due_this_week_tasks)}
                    detail="Your week ahead"
                    icon={<Clock3 className="h-4 w-4" />}
                />
                <Kpi
                    label="Overdue"
                    value={numberFormat.format(data.kpis.overdue_tasks)}
                    detail="Open tasks past due"
                    tone={data.kpis.overdue_tasks ? 'danger' : 'good'}
                    icon={<AlertTriangle className="h-4 w-4" />}
                />
                <Kpi
                    label="Active projects"
                    value={numberFormat.format(data.kpis.active_projects_count)}
                    detail="Projects you are part of"
                    icon={<BriefcaseBusiness className="h-4 w-4" />}
                />
            </div>

            <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
                <div className={`${cardClass} xl:col-span-3`}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                Priority tasks
                            </h3>
                            <p className={`mt-1 text-xs ${mutedClass}`}>
                                Ordered by urgency and due date
                            </p>
                        </div>
                        <div
                            className="flex flex-wrap gap-1"
                            role="group"
                            aria-label="Filter tasks by due date"
                        >
                            {dueFilters.map((filter) => (
                                <button
                                    key={filter.value}
                                    type="button"
                                    onClick={() => onDueFilterChange(filter.value)}
                                    aria-pressed={dueFilter === filter.value}
                                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${dueFilter === filter.value ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-gray-950' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'}`}
                                >
                                    {filter.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <label className={`text-xs ${mutedClass}`} htmlFor="task-status-filter">
                            Status
                        </label>
                        <select
                            id="task-status-filter"
                            value={statusFilter}
                            onChange={(event) => onStatusFilterChange(event.target.value)}
                            className="h-8 max-w-full rounded-md border border-gray-200 bg-white px-2 text-xs text-gray-700 outline-none focus:border-emerald-500 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200"
                        >
                            <option value="">All statuses</option>
                            {statuses.map((status) => (
                                <option key={status.id} value={status.id ?? ''}>
                                    {status.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    {tasks.length ? (
                        <div className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
                            {tasks.slice(0, compact ? 4 : 10).map((task) => (
                                <div
                                    key={task.task_id}
                                    className="flex items-start justify-between gap-3 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-white/2"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">
                                            {task.title}
                                        </p>
                                        <p className={`mt-1 truncate text-xs ${mutedClass}`}>
                                            {task.project.key} · {task.project.name}
                                            {task.milestone ? ` · ${task.milestone.title}` : ''}
                                        </p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <span className="inline-flex max-w-32 items-center gap-1 truncate rounded-md bg-gray-100 px-2 py-1 text-[11px] text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                                            <span
                                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        task.status.color_code || '#94a3b8',
                                                }}
                                            />
                                            {task.status.name}
                                        </span>
                                        <p
                                            className={`mt-1 text-[11px] ${task.is_overdue ? 'font-semibold text-rose-700 dark:text-rose-300' : mutedClass}`}
                                        >
                                            {task.is_overdue ? 'Overdue · ' : ''}
                                            {formatDate(task.end_date)}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <EmptyInline message="No tasks match these filters." />
                    )}
                </div>

                <div className={`${cardClass} xl:col-span-2`}>
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                        Recent task activity
                    </h3>
                    <p className={`mt-1 text-xs ${mutedClass}`}>
                        Latest updates on tasks you handle
                    </p>
                    {data.visualizations.recent_activities.length ? (
                        <div className="mt-2 divide-y divide-gray-100 dark:divide-gray-800">
                            {data.visualizations.recent_activities
                                .slice(0, compact ? 4 : 8)
                                .map((activity) => (
                                    <div key={activity.id} className="flex gap-3 py-3">
                                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                                            <Activity className="h-3.5 w-3.5" />
                                        </span>
                                        <div className="min-w-0">
                                            <p className="text-xs leading-5 text-gray-700 dark:text-gray-200">
                                                {activity.actor_name ?? 'A teammate'}{' '}
                                                {activity.action.replaceAll('_', ' ')}{' '}
                                                <span className="text-gray-500">
                                                    {activity.entity_type.replaceAll('_', ' ')}
                                                </span>
                                            </p>
                                            <p className={`mt-1 text-[11px] ${mutedClass}`}>
                                                {formatDate(activity.created_at)}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    ) : (
                        <EmptyInline message="No recent task activity." />
                    )}
                </div>
            </div>
        </section>
    );
}

function BoardSkeleton({ title }: { title: string }) {
    return (
        <section aria-label={`Loading ${title}`} className="space-y-4">
            <div className="h-12 w-64 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                    <div
                        key={index}
                        className="h-28 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-900"
                    />
                ))}
            </div>
            <div className="h-64 animate-pulse rounded-xl bg-gray-100 dark:bg-gray-900" />
        </section>
    );
}

function QueryError({ title, message }: { title: string; message: string }) {
    return (
        <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm dark:border-rose-900/60 dark:bg-rose-950/20"
        >
            <p className="font-semibold text-rose-800 dark:text-rose-200">
                {title} could not be loaded
            </p>
            <p className="mt-1 text-rose-700 dark:text-rose-300">{message}</p>
        </div>
    );
}

function EmptyState({ title, message }: { title: string; message: string }) {
    return (
        <div
            className={`${cardClass} flex min-h-40 flex-col items-center justify-center text-center`}
        >
            <CircleHelp className="h-5 w-5 text-gray-400" />
            <h2 className="mt-3 text-sm font-semibold text-gray-800 dark:text-gray-200">{title}</h2>
            <p className={`mt-1 max-w-md text-sm ${mutedClass}`}>{message}</p>
        </div>
    );
}

function AccessState({ title, message }: { title: string; message: string }) {
    return (
        <div
            className={`${cardClass} flex min-h-40 flex-col items-center justify-center text-center`}
        >
            <CircleHelp className="h-5 w-5 text-gray-400" />
            <h2 className="mt-3 text-sm font-semibold text-gray-800 dark:text-gray-200">
                {title}
            </h2>
            <p className={`mt-1 max-w-md text-sm ${mutedClass}`}>{message}</p>
        </div>
    );
}

function EmptyInline({ message }: { message: string }) {
    return <p className={`py-5 text-center text-xs ${mutedClass}`}>{message}</p>;
}

function healthColor(status: string): string {
    if (status === 'delayed') return 'bg-rose-500';
    if (status === 'at_risk') return 'bg-amber-500';
    return 'bg-emerald-600 dark:bg-emerald-400';
}

export function DashboardOverviewPage() {
    return <DashboardPage />;
}

export function DashboardOperationalPage() {
    return <DashboardPage operational />;
}
