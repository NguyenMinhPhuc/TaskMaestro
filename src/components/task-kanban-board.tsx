
"use client";

import { useMemo } from 'react';
import type { Task, User, Status } from "@/lib/types";
import { TaskKanbanCard } from './task-kanban-card';
import { FileText } from 'lucide-react';

interface KanbanColumnProps {
  title: string;
  tasks: Task[];
  users: Record<string, User>;
  loggedInUser: User;
  onTaskClick: (task: Task) => void;
  onTaskStatusChange: (taskId: string, status: Status) => void;
}

const KanbanColumn = ({ title, tasks, users, loggedInUser, onTaskClick, onTaskStatusChange }: KanbanColumnProps) => {
  return (
    <div className="flex flex-col flex-shrink-0 w-full sm:w-72 md:w-80">
      <div className="bg-muted rounded-lg p-2 h-full flex flex-col">
        <h3 className="font-semibold p-2 text-foreground">{title} ({tasks.length})</h3>
        <div className="flex-grow space-y-2 p-1 overflow-y-auto min-h-[300px]">
          {tasks.map(task => (
            <TaskKanbanCard 
              key={task.id} 
              task={task} 
              assignees={(task.assigneeIds || []).map(id => users[id]).filter(Boolean)}
              loggedInUser={loggedInUser}
              onClick={() => onTaskClick(task)}
              onStatusChange={(status) => onTaskStatusChange(task.id, status)}
            />
          ))}
        </div>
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

export function TaskKanbanBoard({ tasks, users, loggedInUser, onTaskStatusChange, onTaskClick }: TaskKanbanBoardProps) {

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
        <h3 className="text-lg font-semibold">No Tasks Found</h3>
        <p className="text-sm">Try adding a new task or adjusting your filters.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row gap-4 overflow-x-auto pb-4 -mx-6 px-6">
      <KanbanColumn title="Pending" tasks={columns.pending} users={users} loggedInUser={loggedInUser} onTaskClick={onTaskClick} onTaskStatusChange={onTaskStatusChange} />
      <KanbanColumn title="In Progress" tasks={columns.inProgress} users={users} loggedInUser={loggedInUser} onTaskClick={onTaskClick} onTaskStatusChange={onTaskStatusChange} />
      <KanbanColumn title="Completed" tasks={columns.completed} users={users} loggedInUser={loggedInUser} onTaskClick={onTaskClick} onTaskStatusChange={onTaskStatusChange} />
    </div>
  );
}
