import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { API_ENDPOINTS, getApiUrl } from "@/config/api-config";
import { httpRequest } from "@/shared/libs/http";
import type { In_PaginatedResult } from "@/types/api-type";

const projectTaskMilestoneSchema = z
  .object({
    id: z.string(),
    task_name: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    milestone_name: z.string().nullable().optional(),
    type_name: z.string().nullable().optional(),
    status_name: z.string().nullable().optional(),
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

export type In_ProjectTaskMilestone = z.infer<
  typeof projectTaskMilestoneSchema
>;

export const projectTaskMilestonesKeys = {
  all: ["project-tasks-milestones"] as const,
  list: (projectId: string, page: number, limit: number) =>
    [...projectTaskMilestonesKeys.all, projectId, page, limit] as const,
};

export const useProjectTasksMilestones = ({
  projectId,
  page,
  limit,
}: {
  projectId: string;
  page: number;
  limit: number;
}) =>
  useQuery({
    queryKey: projectTaskMilestonesKeys.list(projectId, page, limit),
    enabled: Boolean(projectId),
    queryFn: async ({ signal }): Promise<In_PaginatedResult<In_ProjectTaskMilestone>> => {
      const query = new URLSearchParams({
        project_id: projectId,
        page: String(page),
        limit: String(limit),
        sort_by: "task_name",
        order_by: "DESC",
      });
      const res = await httpRequest<unknown>(
        `${getApiUrl(API_ENDPOINTS.PROJECT.TASKS_MILESTONES)}?${query.toString()}`,
        { signal },
      );
      const items = z.array(projectTaskMilestoneSchema).parse(res.data);
      const pagination = res.meta?.pagination
        ? paginationMetaSchema.parse(res.meta.pagination)
        : null;
      return {
        items,
        pagination,
        totalRows: res.meta?.total_rows ?? pagination?.total_items ?? items.length,
      };
    },
  });
