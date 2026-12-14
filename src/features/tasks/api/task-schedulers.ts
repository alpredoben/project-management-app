import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { API_ENDPOINTS, getApiUrl } from "@/config/api-config";
import { httpRequest } from "@/shared/libs/http";
import type { In_PaginatedResult } from "@/types/api-type";

const taskSchedulerSchema = z
  .object({
    id: z.string(),
    task_id: z.string().nullable().optional(),
    user_id: z.string().nullable().optional(),
    start_time: z.string(),
    end_time: z.string(),
    actual_hours: z.union([z.string(), z.number()]).nullable().optional(),
    status: z.string().nullable().optional(),
    notes: z.string().nullable().optional(),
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

export type In_TaskScheduler = z.infer<typeof taskSchedulerSchema>;

export interface In_TaskSchedulerPayload {
  user_id: string | null;
  start_time: string;
  end_time: string;
  actual_hours: string;
  status: string;
  notes: string | null;
}

const taskSchedulerKeys = {
  all: ["task-schedulers"] as const,
  list: (taskId: string, page: number, limit: number) =>
    [...taskSchedulerKeys.all, "list", taskId, page, limit] as const,
};

export const taskSchedulerApi = {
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
        queryKey: taskSchedulerKeys.list(taskId, page, limit),
        enabled: Boolean(taskId),
        queryFn: async ({
          signal,
        }): Promise<In_PaginatedResult<In_TaskScheduler>> => {
          const query = new URLSearchParams({
            task_id: taskId,
            page: String(page),
            limit: String(limit),
            sort_by: "start_time",
            order_by: "ASC",
          });
          const response = await httpRequest<unknown>(
            `${getApiUrl(API_ENDPOINTS.TASK_SCHEDULER.LIST)}?${query.toString()}`,
            { signal },
          );
          const items = z.array(taskSchedulerSchema).parse(response.data);
          const pagination = response.meta?.pagination
            ? paginationMetaSchema.parse(response.meta.pagination)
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
      }),
  },
  mutation: {
    useCreate: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async ({
          taskId,
          values,
        }: {
          taskId: string;
          values: In_TaskSchedulerPayload;
        }) => {
          const response = await httpRequest<unknown>(
            getApiUrl(API_ENDPOINTS.TASK_SCHEDULER.CREATE),
            {
              method: "POST",
              body: { ...values, task_id: taskId },
            },
          );
          return taskSchedulerSchema.parse(response.data);
        },
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: taskSchedulerKeys.all,
          });
        },
      });
    },
    useUpdate: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async ({
          id,
          values,
        }: {
          id: string;
          values: In_TaskSchedulerPayload;
        }) => {
          const response = await httpRequest<unknown>(
            getApiUrl(API_ENDPOINTS.TASK_SCHEDULER.UPDATE(id)),
            { method: "PUT", body: values },
          );
          return taskSchedulerSchema.parse(response.data);
        },
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: taskSchedulerKeys.all,
          });
        },
      });
    },
    useDelete: () => {
      const queryClient = useQueryClient();
      return useMutation({
        mutationFn: async (id: string) => {
          const response = await httpRequest<{ id: string }>(
            getApiUrl(API_ENDPOINTS.TASK_SCHEDULER.DELETE(id)),
            { method: "DELETE" },
          );
          return response.data;
        },
        onSuccess: () => {
          void queryClient.invalidateQueries({
            queryKey: taskSchedulerKeys.all,
          });
        },
      });
    },
  },
};
