import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { API_ENDPOINTS, getApiUrl } from "@/config/api-config";
import { httpDownload, httpRequest } from "@/shared/libs/http";
import type { In_PaginatedResult } from "@/types/api-type";

const projectAttachmentSchema = z
  .object({
    id: z.string(),
    file_name: z.string(),
    file_size: z.union([z.number(), z.string()]).nullable().optional(),
    description: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    updated_at: z.string().nullable().optional(),
  })
  .passthrough();

const paginationMetaSchema = z.object({
  current_page: z.number(),
  per_page: z.number(),
  total_items: z.number(),
  total_pages: z.number(),
  has_next_page: z.boolean(),
  has_previous_page: z.boolean(),
});

export type In_ProjectAttachment = z.infer<typeof projectAttachmentSchema>;

const projectAttachmentKeys = {
  all: ["project-attachments"] as const,
  list: (projectId: string, page: number, limit: number) =>
    [...projectAttachmentKeys.all, "list", projectId, page, limit] as const,
};

export const projectAttachmentApi = {
  query: {
    useFetchPaginationList: ({
      projectId,
      page,
      limit,
    }: {
      projectId: string;
      page: number;
      limit: number;
    }) =>
      useQuery({
        queryKey: projectAttachmentKeys.list(projectId, page, limit),
        enabled: Boolean(projectId),
        queryFn: async ({ signal }): Promise<In_PaginatedResult<In_ProjectAttachment>> => {
          const query = new URLSearchParams({
            project_id: projectId,
            page: String(page),
            limit: String(limit),
            sort_by: "created_at",
            order_by: "DESC",
          });
          const res = await httpRequest<unknown>(
            `${getApiUrl(API_ENDPOINTS.PROJECT_ATTACHMENTS.LIST)}?${query.toString()}`,
            { signal },
          );
          const items = z.array(projectAttachmentSchema).parse(res.data);
          const pagination = res.meta?.pagination
            ? paginationMetaSchema.parse(res.meta.pagination)
            : null;
          return {
            items,
            pagination,
            totalRows: res.meta?.total_rows ?? pagination?.total_items ?? items.length,
          };
        },
      }),
  },

  mutation: {
    useUpload: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async ({
          projectId,
          file,
        }: {
          projectId: string;
          file: File;
        }): Promise<unknown> => {
          const formData = new FormData();
          formData.append("file_attachment", file);
          const res = await httpRequest<unknown>(
            getApiUrl(API_ENDPOINTS.PROJECT_ATTACHMENTS.UPLOAD(projectId)),
            { method: "POST", body: formData },
          );
          return res.data;
        },
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: projectAttachmentKeys.all,
          });
        },
      });
    },

    useDelete: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async ({
          projectId,
          attachmentId,
        }: {
          projectId: string;
          attachmentId: string;
        }): Promise<unknown> => {
          const res = await httpRequest<unknown>(
            getApiUrl(
              API_ENDPOINTS.PROJECT_ATTACHMENTS.FILE(projectId, attachmentId),
            ),
            { method: "DELETE" },
          );
          return res.data;
        },
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: projectAttachmentKeys.all,
          });
        },
      });
    },
  },
};

export const downloadProjectAttachment = (
  projectId: string,
  attachmentId: string,
): Promise<Blob> =>
  httpDownload(
    getApiUrl(
      API_ENDPOINTS.PROJECT_ATTACHMENTS.FILE(projectId, attachmentId),
    ),
  );
