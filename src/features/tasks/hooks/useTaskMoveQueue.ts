import { useCallback, useRef, useState } from 'react';
import { ApiError } from '@/shared/libs/apiError';
import {
  SchemaValidateTask,
  type In_TaskStatusChangeResult,
} from '../schemas';

interface MoveState {
  inFlight: boolean;
  pendingStatusId: string | null;
  confirmedStatusId: string;
  confirmedVersion: number;
  failedStatusId: string | null;
}

interface TaskMoveQueueOptions {
  send: (
    taskId: string,
    statusId: string,
    expectedVersion: number,
  ) => Promise<In_TaskStatusChangeResult>;
  onRollback: (taskId: string, statusId: string, error: unknown) => void;
  onConflict: (taskId: string, result: In_TaskStatusChangeResult) => void;
  onConfirm: (taskId: string, result: In_TaskStatusChangeResult) => void;
  onRetry: (taskId: string, statusId: string) => void;
  onSettled: () => void;
}

export function useTaskMoveQueue({
  send,
  onRollback,
  onConflict,
  onConfirm,
  onRetry,
  onSettled,
}: TaskMoveQueueOptions) {
  const states = useRef(new Map<string, MoveState>());
  const activeTaskIds = useRef(new Set<string>());
  const [savingTaskIds, setSavingTaskIds] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [retryableTaskIds, setRetryableTaskIds] = useState<ReadonlySet<string>>(
    new Set(),
  );

  const setTaskSaving = useCallback((taskId: string, saving: boolean) => {
    setSavingTaskIds((current) => {
      const next = new Set(current);
      if (saving) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  }, []);

  const setTaskRetryable = useCallback((taskId: string, retryable: boolean) => {
    setRetryableTaskIds((current) => {
      const next = new Set(current);
      if (retryable) next.add(taskId);
      else next.delete(taskId);
      return next;
    });
  }, []);

  const flush = useCallback(
    async (taskId: string): Promise<void> => {
      const state = states.current.get(taskId);
      if (!state || state.inFlight || state.pendingStatusId === null) return;

      state.inFlight = true;
      activeTaskIds.current.add(taskId);
      setTaskSaving(taskId, true);

      try {
        while (state.pendingStatusId !== null) {
          const target = state.pendingStatusId;
          state.pendingStatusId = null;

          try {
            const result = await send(
              taskId,
              target,
              state.confirmedVersion,
            );
            state.confirmedStatusId = result.task_status_id;
            state.confirmedVersion = result.version;
            state.failedStatusId = null;
            setTaskRetryable(taskId, false);
            onConfirm(taskId, result);
          } catch (error) {
            const conflict =
              error instanceof ApiError && error.status === 409
                ? SchemaValidateTask.changeStatusResult.safeParse(error.data)
                : null;

            const latestTarget = state.pendingStatusId ?? target;
            state.pendingStatusId = null;
            if (conflict?.success) {
              state.confirmedStatusId = conflict.data.task_status_id;
              state.confirmedVersion = conflict.data.version;
              state.failedStatusId = null;
              setTaskRetryable(taskId, false);
              onConflict(taskId, conflict.data);
            } else {
              state.failedStatusId = latestTarget;
              setTaskRetryable(taskId, true);
              onRollback(taskId, state.confirmedStatusId, error);
            }
            break;
          }
        }
      } finally {
        state.inFlight = false;
        activeTaskIds.current.delete(taskId);
        setTaskSaving(taskId, false);
      }

      if (state.failedStatusId === null) states.current.delete(taskId);
      if (activeTaskIds.current.size === 0) onSettled();
    },
    [
      onConfirm,
      onConflict,
      onRollback,
      onSettled,
      send,
      setTaskRetryable,
      setTaskSaving,
    ],
  );

  const enqueue = useCallback(
    (
      taskId: string,
      currentStatusId: string,
      currentVersion: number,
      targetStatusId: string,
    ) => {
      const state = states.current.get(taskId) ?? {
        inFlight: false,
        pendingStatusId: null,
        confirmedStatusId: currentStatusId,
        confirmedVersion: currentVersion,
        failedStatusId: null,
      };
      state.pendingStatusId = targetStatusId;
      state.failedStatusId = null;
      states.current.set(taskId, state);
      setTaskRetryable(taskId, false);
      void flush(taskId);
    },
    [flush, setTaskRetryable],
  );

  const retry = useCallback(
    (taskId: string) => {
      const state = states.current.get(taskId);
      if (!state?.failedStatusId) return;
      const target = state.failedStatusId;
      state.failedStatusId = null;
      state.pendingStatusId = target;
      setTaskRetryable(taskId, false);
      onRetry(taskId, target);
      void flush(taskId);
    },
    [flush, onRetry, setTaskRetryable],
  );


  console.log(`Record :`, {savingTaskIds, retryableTaskIds})
  return { enqueue, retry, savingTaskIds, retryableTaskIds };
}
