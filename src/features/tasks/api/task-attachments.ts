import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { API_ENDPOINTS, getApiUrl } from '@/config/api-config';
import { httpDownload, httpRequest } from '@/shared/libs/http';
import type { In_PaginatedResult } from '@/types/api-type';

const taskAttachmentSchema = z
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

export type In_TaskAttachment = z.infer<typeof taskAttachmentSchema>;

const taskAttachmentKeys = {
  all: ['task-attachments'] as const,
  list: (taskId: string, page: number, limit: number) =>
    [...taskAttachmentKeys.all, 'list', taskId, page, limit] as const,
};

export const taskAttachmentApi = {
  query: {
    useFetchPaginationList: ({
      taskId,
      page,
      limit,
    }: {
      taskId: string;
      page: number;
      limit: number;
    }) =>
      useQuery({
        queryKey: taskAttachmentKeys.list(taskId, page, limit),
        enabled: Boolean(taskId),
        queryFn: async ({ signal }): Promise<In_PaginatedResult<In_TaskAttachment>> => {
          const query = new URLSearchParams({
            task_id: taskId,
            page: String(page),
            limit: String(limit),
            sort_by: 'created_at',
            order_by: 'DESC',
          });
          const res = await httpRequest<unknown>(
            `${getApiUrl(API_ENDPOINTS.TASK_ATTACHMENTS.LIST)}?${query.toString()}`,
            { signal },
          );
          const items = z.array(taskAttachmentSchema).parse(res.data);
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
          taskId,
          file,
        }: {
          taskId: string;
          file: File;
        }): Promise<unknown> => {
          const formData = new FormData();
          formData.append('file_attachment', file);
          const res = await httpRequest<unknown>(
            getApiUrl(API_ENDPOINTS.TASK_ATTACHMENTS.UPLOAD(taskId)),
            { method: 'POST', body: formData },
          );
          return res.data;
        },
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: taskAttachmentKeys.all,
          });
        },
      });
    },

    useDelete: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async ({
          taskId,
          attachmentId,
        }: {
          taskId: string;
          attachmentId: string;
        }): Promise<unknown> => {
          const res = await httpRequest<unknown>(
            getApiUrl(
              API_ENDPOINTS.TASK_ATTACHMENTS.FILE(taskId, attachmentId),
            ),
            { method: 'DELETE' },
          );
          return res.data;
        },
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: taskAttachmentKeys.all,
          });
        },
      });
    },
  },
};

export const downloadTaskAttachment = (
  taskId: string,
  attachmentId: string,
): Promise<Blob> =>
  httpDownload(
    getApiUrl(API_ENDPOINTS.TASK_ATTACHMENTS.FILE(taskId, attachmentId)),
  );
