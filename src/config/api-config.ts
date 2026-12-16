import { API_BASE_URL } from './env-config';

const pathById = (path: string, id: string | null): string => {
    return `${path}/${id}`;
};

export const API_ENDPOINTS = {
    AUTH: {
        LOGIN: 'auth/login',
        REGISTER: 'auth/register',
        FORGOT_PASSWORD: 'auth/forgot-password',
        VERIFY_EMAIL: (token: string) => `auth/verified-email?token=${token}`,
        REFRESH_TOKEN: 'auth/refresh-token',
        RESET_PASSWORD: 'auth/reset-password',
        LOGOUT: 'auth/logout',
        PROFILE: 'auth/me',
        CHANGE_AVATAR: 'auth/change-avatar',
        UPDATE_ACCOUNT: 'auth/update-account',
        CHANGE_PASSWORD_MANUAL: 'auth/change-password-manual',
    },
    ROLE: {
        LIST: 'role/list',
        FIND: (id: string | null) => pathById('role/find', id),
        CREATE: 'role/create',
        UPDATE: (id: string | null) => pathById('role/update', id),
        DELETE: (id: string | null) => pathById('role/delete', id),
        INSERT_PERMISSIONS: (id: string | null) => `role/${id}/insert-permissions`,
    },
    PERMISSION: {
        LIST: 'permission/list',
        LIST_GROUP: 'permission/list-group',
        FIND: (id: string | null) => pathById('permission/find', id),
        CREATE: 'permission/create',
        UPDATE: (id: string | null) => pathById('permission/update', id),
        DELETE: (id: string | null) => pathById('permission/delete', id),
    },
    USER: {
        LIST: 'user/list',
        FIND: (id: string | null) => pathById('user/find', id),
        CREATE: 'user/create',
        UPDATE: (id: string | null) => pathById('user/update', id),
        DELETE: (id: string | null) => pathById('user/delete', id),
        INSERT_ROLES: (id: string | null) => `user/${id}/insert-roles`,
    },
    PROJECT_TYPE: {
        LIST: 'project-types/list',
        FIND: (id: string | null) => pathById('project-types/find', id),
        CREATE: 'project-types/create',
        UPDATE: (id: string | null) => pathById('project-types/update', id),
        DELETE: (id: string | null) => pathById('project-types/delete', id),
    },
    PROJECT_STATUS: {
        LIST: 'project-status/list',
        FIND: (id: string | null) => pathById('project-status/find', id),
        CREATE: 'project-status/create',
        UPDATE: (id: string | null) => pathById('project-status/update', id),
        DELETE: (id: string | null) => pathById('project-status/delete', id),
    },
    PROJECT: {
        LIST: 'projects/list',
        TASKS_MILESTONES: 'projects/tasks-milestones',
        FIND: (id: string | null) => pathById('projects/find', id),
        CREATE: 'projects/create',
        UPDATE: (id: string | null) => pathById('projects/update', id),
        DELETE: (id: string | null) => pathById('projects/delete', id),
        CHANGE_STATUS: (id: string | null) => `project/${id}/change-status`,
        CHANGE_TYPE: (id: string | null) => `project/${id}/change-type`,
        TASK_TRACKING: (projectId: string | null) => pathById('projects/task-tracking', projectId),
    },
    MILESTONE: {
        LIST: 'milestone/list',
        FIND: (id: string | null) => pathById('milestone/find', id),
        CREATE: 'milestone/create',
        UPDATE: (id: string | null) => pathById('milestone/update', id),
        DELETE: (id: string | null) => pathById('milestone/delete', id),
    },
    TASK: {
        LIST: 'tasks/list',
        FIND: (id: string | null) => pathById('tasks/find', id),
        CREATE: 'tasks/create',
        UPDATE: (id: string | null) => pathById('tasks/update', id),
        DELETE: (id: string | null) => pathById('tasks/delete', id),
        CHANGE_STATUS: (id: string | null) => `tasks/${id}/change-status`,
    },
    TASK_SCHEDULER: {
        LIST: 'task-scheduler/list',
        CREATE: 'task-scheduler/create',
        UPDATE: (id: string) => `task-scheduler/update/${id}`,
        DELETE: (id: string) => `task-scheduler/delete/${id}`,
    },
    TASK_ATTACHMENTS: {
        LIST: 'task-attachments/list',
        UPLOAD: (taskId: string) => `task-attachments/task/${taskId}/file-attachment`,
        FILE: (taskId: string, attachmentId: string) =>
            `task-attachments/task/${taskId}/file-attachment/${attachmentId}`,
    },
    PROJECT_ATTACHMENTS: {
        LIST: 'project-attachments/list',
        UPLOAD: (projectId: string) => `project-attachments/project/${projectId}/file-attachment`,
        FILE: (projectId: string, attachmentId: string) =>
            `project-attachments/project/${projectId}/file-attachment/${attachmentId}`,
    },
    WORKSPACE: {
        LIST: 'workspace/list',
        FIND: (id: string | null) => pathById('workspace/find', id),
        CREATE: 'workspace/create',
        UPDATE: (id: string | null) => pathById('workspace/update', id),
        DELETE: (id: string | null) => pathById('workspace/delete', id),
    },
    TASK_STATUS: {
        ALL: 'task-status/all',
        LIST: 'task-status/list',
        FIND: (id: string | null) => pathById('task-status/find', id),
        CREATE: 'task-status/create',
        UPDATE: (id: string | null) => pathById('task-status/update', id),
        DELETE: (id: string | null) => pathById('task-status/delete', id),
    },
    TASK_TYPE: {
        LIST: 'task-type/list',
        FIND: (id: string | null) => pathById('task-type/find', id),
        CREATE: 'task-type/create',
        UPDATE: (id: string | null) => pathById('task-type/update', id),
        DELETE: (id: string | null) => pathById('task-type/delete', id),
    },
    POSITION: {
        LIST: 'position/list',
        FIND: (id: string | null) => pathById('position/find', id),
        CREATE: 'position/create',
        UPDATE: (id: string | null) => pathById('position/update', id),
        DELETE: (id: string | null) => pathById('position/delete', id),
    },
    WORKSPACE_MEMBERS: {
        LIST: 'workspace-members/list',
        FIND: (id: string | null) => pathById('workspace-members/find', id),
        CREATE: 'workspace-members/create',
        UPDATE: (id: string | null) => pathById('workspace-members/update', id),
        DELETE: (id: string | null) => pathById('workspace-members/delete', id),
    },
    PROJECT_MEMBERS: {
        LIST: 'project-members/list',
        FIND: (id: string | null) => pathById('project-members/find', id),
        CREATE: 'project-members/create',
        UPDATE: (id: string | null) => pathById('project-members/update', id),
        SET_PERSON_IN_CHARGE: (projectId: string | null) =>
            `project-members/update/${projectId}/set-person-in-charge`,
        DELETE: (id: string | null) => pathById('project-members/delete', id),
    },
    DASHBOARD: {
        EXECUTIVE: 'dashboard/executive',
        PROJECT_MANAGER: 'dashboard/project-manager',
        WORK_MEMBERS: 'dashboard/work-members',
    },
} as const;

export const getApiUrl = (endpoint: string): string => {
    return `${API_BASE_URL}/${endpoint}` as string;
};
