import { useQuery } from '@tanstack/react-query';
import { API_ENDPOINTS, getApiUrl } from '@/config/api-config';
import { httpRequest } from '@/shared/libs/http';

export type DashboardDueFilter = 'all' | 'today' | 'this_week' | 'overdue';

export interface ExecutiveDashboard {
    kpis: {
        total_active_projects: number;
        health_percentage: { on_track: number; at_risk: number; delayed: number };
        health_counts: { on_track: number; at_risk: number; delayed: number };
        total_completed_milestones: number;
        active_members_per_workspace: number;
    };
    visualizations: {
        project_progress: Array<{
            project_id: string;
            project_name: string;
            project_key: string;
            progress_percentage: number;
            completed_tasks: number;
            total_tasks: number;
            completed_milestones: number;
            total_milestones: number;
            health_status: 'on_track' | 'at_risk' | 'delayed';
        }>;
        project_status_breakdown: Array<{
            status_id: string | null;
            status_name: string;
            color_code: string;
            count: number;
        }>;
        projects_with_overdue_milestones: Array<{
            project_id: string;
            project_name: string;
            project_key: string;
            milestone_id: string;
            milestone_title: string;
            milestone_status: string;
            nearest_due_date: string | null;
            overdue_tasks_count: number;
        }>;
    };
}

export interface ProjectManagerDashboard {
    project: { id: string; workspace_id: string; name: string; key: string };
    kpis: {
        milestone_completion_rate: number;
        completed_milestones: number;
        total_milestones: number;
        task_completion_rate: number;
        completed_tasks: number;
        total_tasks: number;
        overdue_tasks: number;
        unassigned_tasks: number;
    };
    visualizations: {
        milestone_timeline: Array<{
            milestone_id: string;
            title: string;
            status: string;
            start_date: string | null;
            end_date: string | null;
            total_tasks: number;
            completed_tasks: number;
        }>;
        task_status_distribution: Array<{
            status_id: string;
            status_name: string;
            color_code: string;
            task_count: number;
        }>;
        member_workload_table: Array<{
            user_id: string;
            name: string;
            avatar_url: string | null;
            person_in_charge: boolean;
            assigned_tasks: number;
            active_tasks: number;
            completed_tasks: number;
            overdue_tasks: number;
            estimated_hours: number;
            scheduled_hours: number;
        }>;
    };
}

export interface WorkMemberDashboard {
    kpis: {
        due_today_tasks: number;
        due_this_week_tasks: number;
        overdue_tasks: number;
        active_projects_count: number;
    };
    visualizations: {
        prioritized_tasks: Array<{
            task_id: string;
            task_key: string;
            title: string;
            priority: string;
            priority_score: number;
            start_date: string | null;
            end_date: string | null;
            is_due_today: boolean;
            is_due_this_week: boolean;
            is_overdue: boolean;
            is_done: boolean;
            project: { id: string; name: string; key: string };
            milestone: { id: string; title: string; status: string } | null;
            status: { id: string | null; name: string; color_code: string };
        }>;
        recent_activities: Array<{
            id: string;
            action: string;
            entity_type: string;
            entity_id: string;
            created_at: string;
            actor_name: string | null;
        }>;
    };
}

const dashboardKeys = {
    all: ['dashboard'] as const,
    executive: (workspaceId: string) => ['dashboard', 'executive', workspaceId] as const,
    projectManager: (projectId: string) => ['dashboard', 'project-manager', projectId] as const,
    workMembers: (filters: Record<string, string>) =>
        ['dashboard', 'work-members', filters] as const,
};

export const dashboardApi = {
    query: {
        useExecutive: (workspaceId: string) =>
            useQuery({
                queryKey: dashboardKeys.executive(workspaceId),
                queryFn: async ({ signal }): Promise<ExecutiveDashboard> => {
                    const query = new URLSearchParams({ workspace_id: workspaceId });
                    const response = await httpRequest<ExecutiveDashboard>(
                        `${getApiUrl(API_ENDPOINTS.DASHBOARD.EXECUTIVE)}?${query}`,
                        { signal },
                    );
                    return response.data;
                },
                enabled: Boolean(workspaceId),
            }),

        useProjectManager: (projectId: string) =>
            useQuery({
                queryKey: dashboardKeys.projectManager(projectId),
                queryFn: async ({ signal }): Promise<ProjectManagerDashboard> => {
                    const query = new URLSearchParams({ project_id: projectId });
                    const response = await httpRequest<ProjectManagerDashboard>(
                        `${getApiUrl(API_ENDPOINTS.DASHBOARD.PROJECT_MANAGER)}?${query}`,
                        { signal },
                    );
                    return response.data;
                },
                enabled: Boolean(projectId),
            }),

        useWorkMembers: (filters: {
            workspaceId?: string;
            projectId?: string;
            statusId?: string;
            dueFilter: DashboardDueFilter;
        }) =>
            useQuery({
                queryKey: dashboardKeys.workMembers({
                    workspaceId: filters.workspaceId ?? '',
                    projectId: filters.projectId ?? '',
                    statusId: filters.statusId ?? '',
                    dueFilter: filters.dueFilter,
                }),
                queryFn: async ({ signal }): Promise<WorkMemberDashboard> => {
                    const query = new URLSearchParams({ activity_limit: '8' });
                    if (filters.workspaceId) query.set('workspace_id', filters.workspaceId);
                    if (filters.projectId) query.set('project_id', filters.projectId);
                    if (filters.statusId) query.set('status_id', filters.statusId);
                    if (filters.dueFilter !== 'all') query.set('due_filter', filters.dueFilter);
                    const response = await httpRequest<WorkMemberDashboard>(
                        `${getApiUrl(API_ENDPOINTS.DASHBOARD.WORK_MEMBERS)}?${query}`,
                        { signal },
                    );
                    return response.data;
                },
            }),
    },
};
