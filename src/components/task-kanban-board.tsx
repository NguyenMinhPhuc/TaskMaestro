
"use client";

import { useMemo } from 'react';
import type { Task, User, Status } from "@/lib/types";
import { TaskKanbanCard } from './task-kanban-card';
import { FileText } from 'lucide-react';

interface KanbanColumnProps {
  title: string;
  tasks: Task[];
  users: Record<string, User>;
  onTaskClick: (task: Task) => void;
}

const KanbanColumn = ({ title, tasks, users, onTaskClick }: KanbanColumnProps) => {
  return (
    <div className="flex flex-col w-full md:w-1/3 bg-muted/50 rounded-lg p-2">
      <h3 className="font-semibold p-2 text-foreground">{title} ({tasks.length})</h3>
      <div className="flex-grow space-y-2 p-1 overflow-y-auto min-h-[300px]">
        {tasks.map(task => (
          <TaskKanbanCard 
            key={task.id} 
            task={task} 
            assignees={(task.assigneeIds || []).map(id => users[id]).filter(Boolean)}
            onClick={() => onTaskClick(task)}
          />
        ))}
      </div>
    </div>
  );
};


interface TaskKanbanBoardProps {
  tasks: Task[];
  users: Record<string, User>;
  loggedInUser: User;
  onTaskStatusChange: (taskId: string, status: Status) => void;
  onTaskClick: (task: Task) => void;
}

export function TaskKanbanBoard({ tasks, users, onTaskClick }: TaskKanbanBoardProps) {

  const columns = useMemo(() => {
    const pending = tasks.filter(t => t.status === 'pending');
    const inProgress = tasks.filter(t => t.status === 'in-progress');
    const completed = tasks.filter(t => t.status === 'completed');
    return { pending, inProgress, completed };
  }, [tasks]);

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
    <div className="flex flex-col md:flex-row gap-4">
      <KanbanColumn title="Chờ" tasks={columns.pending} users={users} onTaskClick={onTaskClick} />
      <KanbanColumn title="Đang làm" tasks={columns.inProgress} users={users} onTaskClick={onTaskClick} />
      <KanbanColumn title="Hoàn thành" tasks={columns.completed} users={users} onTaskClick={onTaskClick} />
    </div>
  );
}
