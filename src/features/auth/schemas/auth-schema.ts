import { z } from 'zod';

const permissionItem = z.object({
    id: z.string(),
    name: z.string(),
    module: z.string(),
});

const password = z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72)
    .refine(
        (value) => new TextEncoder().encode(value).length <= 72,
        'Password must be at most 72 bytes',
    );

export const SchemaValidateAuth = {
    login: z.object({
        email: z.string().email('Enter a valid email address'),
        password: z.string().min(8, 'Password must be at least 8 characters').max(72),
        remember_password: z.boolean().default(false),
    }),
    register: z
        .object({
            name: z.string().trim().min(1, 'Full name is required').max(150),
            nip: z.string().trim().min(1, 'NIP is required').max(50),
            email: z.string().email('Enter a valid email address'),
            password,
            confirm_password: password,
        })
        .refine((data) => data.password === data.confirm_password, {
            message: 'Passwords do not match',
            path: ['confirm_password'],
        }),
    forgotPassword: z.object({
        email: z.string().email('Enter a valid email address'),
    }),
    resetPassword: z
        .object({
            token: z
                .string()
                .trim()
                .regex(/^[a-f\d]{64}$/i, 'Enter a valid reset token'),
            new_password: password,
            confirm_password: password,
        })
        .refine((data) => data.new_password === data.confirm_password, {
            message: 'Passwords do not match',
            path: ['confirm_password'],
        }),
    authToken: z.object({
        token_type: z.literal('Bearer'),
        access_token: z.string().min(1),
        refresh_token: z.string().min(1),
    }),
    updateAccount: z.object({
        name: z.string().trim().min(1, 'Name is required').max(150),
        nip: z.string().trim().min(1, 'NIP is required').max(50),
        phone: z.string().max(150).nullable().optional(),
    }),
    changePassword: z
        .object({
            old_password: z.string().min(1, 'Current password is required'),
            new_password: password,
            confirm_password: password,
        })
        .refine((data) => data.new_password === data.confirm_password, {
            message: 'Passwords do not match',
            path: ['confirm_password'],
        }),
    authPermissionItem: permissionItem,
    authRoleItem: z.object({
        id: z.string(),
        name: z.string(),
        slug: z.string().nullable(),
        scope: z.enum(['global', 'workspace', 'project']),
        permissions: z.array(permissionItem),
    }),
} as const;

const authPositionSchema = z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
});

const authProjectSchema = z.object({
    id: z.string(),
    workspace_id: z.string(),
    name: z.string(),
    key: z.string(),
    person_in_charge: z.boolean(),
    role: SchemaValidateAuth.authRoleItem.nullable(),
});

const authWorkspaceSchema = z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    logo_url: z.string().nullable(),
    joined_at: z.string(),
    position: authPositionSchema.nullable(),
    role: SchemaValidateAuth.authRoleItem.nullable(),
    projects: z.array(authProjectSchema),
});

export const authProfileSchema = z.object({
    id: z.string(),
    name: z.string(),
    nip: z.string().nullable(),
    email: z.string().email(),
    phone_number: z.string().nullable(),
    avatar_url: z.string().nullable(),
    is_active: z.boolean(),
    is_email_verified: z.boolean(),
    is_authenticated: z.boolean(),
    last_login_at: z.string().nullable(),
    roles: z.array(SchemaValidateAuth.authRoleItem),
    permissions: z.array(SchemaValidateAuth.authPermissionItem),
    permission_names: z.array(z.string()),
    workspaces: z.array(authWorkspaceSchema),
});

export type FormPayloadAuth = {
    Login: z.infer<typeof SchemaValidateAuth.login>;
    Register: z.infer<typeof SchemaValidateAuth.register>;
    ForgotPassword: z.infer<typeof SchemaValidateAuth.forgotPassword>;
    ResetPassword: z.infer<typeof SchemaValidateAuth.resetPassword>;
    Account: z.infer<typeof SchemaValidateAuth.updateAccount>;
    ChangePassword: z.infer<typeof SchemaValidateAuth.changePassword>;
};
