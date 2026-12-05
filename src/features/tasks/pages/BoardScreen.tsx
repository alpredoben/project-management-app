import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import type {
  In_TaskStatusSummary,
  In_TaskTrackingItem,
} from '@/types/api-type';
import { TaskBoardCard } from '../components/TaskBoardCard';

export interface BoardScreenProps {
  tasks: In_TaskTrackingItem[];
  statuses: In_TaskStatusSummary[];
  onTaskClick: (taskId: string) => void;
  onCreateTask: (statusId?: string) => void;
  onMoveTask: (
    taskId: string,
    currentStatusId: string,
    targetStatusId: string,
    expectedVersion: number,
  ) => void;
  savingTaskIds: ReadonlySet<string>;
  retryableTaskIds: ReadonlySet<string>;
  onRetryTaskMove: (taskId: string) => void;
}

export function BoardScreen({
  tasks,
  statuses,
  onTaskClick,
  onCreateTask,
  onMoveTask,
  savingTaskIds,
  retryableTaskIds,
  onRetryTaskMove,
}: BoardScreenProps) {
  const [draggedTask, setDraggedTask] = useState<{
    id: string;
    statusId: string;
    version: number;
  } | null>(null);
  const [dragOverStatusId, setDragOverStatusId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const moveTask = (
    taskId: string,
    currentStatusId: string,
    targetStatusId: string,
    expectedVersion: number,
  ) => {
    if (!targetStatusId || currentStatusId === targetStatusId) return;
    const targetStatus = statuses.find((status) => status.id === targetStatusId);
    console.log( `Target status : ${targetStatus}`)
    onMoveTask(taskId, currentStatusId, targetStatusId, expectedVersion);
    setAnnouncement(
      targetStatus
        ? `Task moved to ${targetStatus.name}.`
        : 'Task status updated.',
    );
  };

  const tasksByStatus = useMemo(() => {
    const grouped = new Map<string, In_TaskTrackingItem[]>();
    for (const task of tasks) {
      const statusId =
        task.task_status_id ?? task.task_status?.id ?? 'unassigned';
      const statusTasks = grouped.get(statusId) ?? [];
      statusTasks.push(task);
      grouped.set(statusId, statusTasks);
    }
    return grouped;
  }, [tasks]);

  return (
    <div className="flex min-w-max items-stretch gap-4 pb-4">
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {statuses.map((status) => {
        const columnTasks = tasksByStatus.get(status.id) ?? [];
        const dotColor = status.color_code || '#6366f1';
        const canCreateTask = ['backlog', 'to do'].includes(
          status.name.trim().toLowerCase(),
        );

        return (
          <div
            key={status.id}
            className={`flex w-[290px] sm:w-[305px] shrink-0 flex-col gap-3 rounded-xl ${
              dragOverStatusId === status.id ? 'bg-brand-50/70 dark:bg-brand-950/20' : ''
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              setDragOverStatusId(status.id);
            }}
            onDragLeave={(event) => {
              const nextTarget = event.relatedTarget;
              if (
                !(nextTarget instanceof Node) ||
                !event.currentTarget.contains(nextTarget)
              ) {
                setDragOverStatusId(null);
              }
            }}
            onDrop={(event) => {
              event.preventDefault();
              const taskId = event.dataTransfer.getData('text/plain');
              const task = draggedTask?.id === taskId ? draggedTask : null;
              console.log(`Task ID: ${taskId}.`)
              console.log(`Task Dragged ${task}`)
              if (task) {
                moveTask(task.id, task.statusId, status.id, task.version);
              }
              setDraggedTask(null);
              setDragOverStatusId(null);
            }}
          >
            <div className="sticky top-0 z-20 flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 shadow-2xs dark:border-gray-800 dark:bg-gray-900">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: dotColor }}
                />
                <span className="truncate text-xs font-semibold text-gray-800 dark:text-white">
                  {status.name}
                </span>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-gray-200 bg-gray-50 px-1.5 text-[11px] font-semibold text-gray-600 tabular-nums dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                  {columnTasks.length}
                </span>
              </div>
              {canCreateTask && (
                <button
                  type="button"
                  onClick={() => onCreateTask(status.id)}
                  className="rounded-md p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
                  title={`Add task to ${status.name}`}
                  aria-label={`Add task to ${status.name}`}
                >
                  <Plus className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex min-h-20 flex-col gap-2.5 rounded-xl">
              {columnTasks.map((task) => (
                <TaskBoardCard
                  key={task.id}
                  task={task}
                  onClick={() => onTaskClick(task.id)}
                  onDragStart={(event) => {
                    const currentStatusId =
                      task.task_status_id ?? task.task_status?.id ?? '';
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', task.id);
                    setDraggedTask({
                      id: task.id,
                      statusId: currentStatusId,
                      version: task.version,
                    });
                  }}
                  onDragEnd={() => setDraggedTask(null)}
                  isSaving={savingTaskIds.has(task.id)}
                  canRetry={retryableTaskIds.has(task.id)}
                  onRetry={() => onRetryTaskMove(task.id)}
                />
              ))}
            </div>

            {canCreateTask && (
              <button
                type="button"
                onClick={() => onCreateTask(status.id)}
                className="flex w-full items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-gray-500 transition-all hover:bg-white hover:text-brand-600 hover:shadow-2xs dark:text-gray-400 dark:hover:bg-gray-900 dark:hover:text-brand-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Task</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
