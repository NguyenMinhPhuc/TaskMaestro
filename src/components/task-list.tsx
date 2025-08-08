
"use client";

import type { Task, User, Status } from "@/lib/types";
import { TaskItem } from "./task-item";
import { FileText } from "lucide-react";

interface TaskListProps {
  tasks: Task[];
  users: Record<string, User>;
  canDelete: boolean;
  onTaskStatusChange: (taskId: string, status: Status) => void;
  onTaskDelete: (taskId: string) => void;
}

export function TaskList({ tasks, users, canDelete, onTaskStatusChange, onTaskDelete }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
        <FileText className="h-12 w-12" />
        <h3 className="text-lg font-semibold">Không có công việc nào</h3>
        <p className="text-sm">Hãy thử thêm công việc mới hoặc điều chỉnh bộ lọc của bạn.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {tasks.map(task => (
        <TaskItem
          key={task.id}
          task={task}
          assignee={task.assigneeId ? users[task.assigneeId] : undefined}
          canDelete={canDelete}
          onStatusChange={(status) => onTaskStatusChange(task.id, status)}
          onDelete={() => onTaskDelete(task.id)}
        />
      ))}
    </div>
  );
}
