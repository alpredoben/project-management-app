import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { API_ENDPOINTS, getApiUrl } from "@/config/api-config";
import type { In_PaginatedResult, In_QueryParam } from "@/types/api-type";
import { httpRequest } from "@/shared/libs/http";

const projectMemberSchema = z
  .object({
    id: z.string(),
    project_id: z.string().optional(),
    user_id: z.string().optional(),
    role_id: z.string().nullable().optional(),
    person_in_charge: z.boolean().nullable().optional(),
    created_at: z.string().optional(),
    updated_at: z.string().optional(),
    project: z
      .object({
        id: z.string(),
        name: z.string(),
        logo_url: z.string().nullable().optional(),
      })
      .passthrough()
      .optional(),
    user: z
      .object({
        id: z.string(),
        name: z.string(),
        email: z.string().nullable().optional(),
        nip: z.string().nullable().optional(),
        avatar_url: z.string().nullable().optional(),
      })
      .passthrough()
      .optional(),
    role: z
      .object({
        id: z.string(),
        name: z.string(),
        slug: z.string().optional(),
      })
      .nullable()
      .optional(),
  })
  .passthrough();

export type In_ProjectMember = z.infer<typeof projectMemberSchema>;

interface ProjectMemberQueryParams extends In_QueryParam {
  project_id: string;
}

interface ProjectMemberPayload {
  project_id: string;
  user_id: string;
  role_id?: string | null;
}

const projectMemberKeys = {
  all: ["project-members"] as const,
  list: (params: ProjectMemberQueryParams) =>
    ["project-members", "list", params] as const,
};

const buildQueryString = (params: ProjectMemberQueryParams) => {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value));
    }
  }
  return `?${query.toString()}`;
};

export const projectMemberApi = {
  query: {
    useFetchPaginationList: (params: ProjectMemberQueryParams) =>
      useQuery({
        queryKey: projectMemberKeys.list(params),
        queryFn: async ({
          signal,
        }): Promise<In_PaginatedResult<In_ProjectMember>> => {
          const endpoint = `${getApiUrl(API_ENDPOINTS.PROJECT_MEMBERS.LIST)}${buildQueryString(params)}`;
          const response = await httpRequest<unknown>(endpoint, { signal });
          const items = z.array(projectMemberSchema).parse(response.data);
          const pagination = response.meta?.pagination
            ? z
                .object({
                  current_page: z.number(),
                  per_page: z.number(),
                  total_items: z.number(),
                  total_pages: z.number(),
                  has_next_page: z.boolean(),
                  has_previous_page: z.boolean(),
                })
                .parse(response.meta.pagination)
            : null;
          return {
            items,
            pagination,
            totalRows:
              response.meta?.total_rows ??
              pagination?.total_items ??
              items.length,
          };
        },
        enabled: Boolean(params.project_id),
      }),
  },
  mutation: {
    useCreate: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async (payload: ProjectMemberPayload) => {
          const response = await httpRequest<unknown>(
            getApiUrl(API_ENDPOINTS.PROJECT_MEMBERS.CREATE),
            { method: "POST", body: payload },
          );
          return projectMemberSchema.parse(response.data);
        },
        onSuccess: () =>
          queryClient.invalidateQueries({ queryKey: projectMemberKeys.all }),
      });
    },
    useUpdate: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async ({
          id,
          payload,
        }: {
          id: string;
          payload: Pick<ProjectMemberPayload, "user_id" | "role_id">;
        }) => {
          const response = await httpRequest<unknown>(
            getApiUrl(API_ENDPOINTS.PROJECT_MEMBERS.UPDATE(id)),
            { method: "PUT", body: payload },
          );
          return projectMemberSchema.parse(response.data);
        },
        onSuccess: () =>
          queryClient.invalidateQueries({ queryKey: projectMemberKeys.all }),
      });
    },
    useDelete: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async (id: string) => {
          await httpRequest<unknown>(
            getApiUrl(API_ENDPOINTS.PROJECT_MEMBERS.DELETE(id)),
            { method: "DELETE" },
          );
        },
        onSuccess: () =>
          queryClient.invalidateQueries({ queryKey: projectMemberKeys.all }),
      });
    },
    useSetPersonInCharge: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async ({
          projectId,
          userId,
        }: {
          projectId: string;
          userId: string;
        }) => {
          await httpRequest<unknown>(
            getApiUrl(
              API_ENDPOINTS.PROJECT_MEMBERS.SET_PERSON_IN_CHARGE(projectId),
            ),
            {
              method: "PUT",
              body: { data_pic: { membersIds: [userId] } },
            },
          );
        },
        onSuccess: () =>
          queryClient.invalidateQueries({ queryKey: projectMemberKeys.all }),
      });
    },
  },
};
