"use client";

import type { Task, User } from "@/lib/types";
import { TaskItem } from "./task-item";
import { FileText } from "lucide-react";

interface TaskListProps {
  tasks: Task[];
  users: Record<string, User>;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

export function TaskList({ tasks, users, onToggleTask, onDeleteTask }: TaskListProps) {
  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
        <FileText className="h-12 w-12" />
        <h3 className="text-lg font-semibold">No Tasks Found</h3>
        <p className="text-sm">Try adding a new task or adjusting your filters.</p>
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
          onToggle={onToggleTask}
          onDelete={onDeleteTask}
        />
      ))}
    </div>
  );
}