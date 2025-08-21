
"use client";

import { useMemo } from 'react';
import type { Task, User, Status } from "@/lib/types";
import { TaskKanbanCard } from './task-kanban-card';
import { FileText, Flame, ChevronsRight, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PriorityColumnProps {
  title: string;
  tasks: Task[];
  users: Record<string, User>;
  loggedInUser: User;
  onTaskClick: (task: Task) => void;
  onTaskStatusChange: (taskId: string, status: Status) => void;
  icon: React.ReactNode;
  className?: string;
}

const PriorityColumn = ({ title, tasks, users, loggedInUser, onTaskClick, onTaskStatusChange, icon, className }: PriorityColumnProps) => {
  return (
    <div className="flex flex-col flex-1 w-full">
      <div className={cn("rounded-lg p-2 h-full flex flex-col", className)}>
        <h3 className="font-semibold p-2 flex items-center gap-2">
            {icon}
            {title} ({tasks.length})
        </h3>
        <div className="flex-grow space-y-2 p-1 overflow-y-auto min-h-[300px] bg-muted/50 rounded-md">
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


interface TaskPriorityBoardProps {
  tasks: Task[];
  users: Record<string, User>;
  loggedInUser: User;
  onTaskStatusChange: (taskId: string, status: Status) => void;
  onTaskClick: (task: Task) => void;
}

export function TaskPriorityBoard({ tasks, users, loggedInUser, onTaskStatusChange, onTaskClick }: TaskPriorityBoardProps) {

  const columns = useMemo(() => {
    const high = tasks.filter(t => t.priority === 'high');
    const medium = tasks.filter(t => t.priority === 'medium');
    const low = tasks.filter(t => t.priority === 'low');
    return { high, medium, low };
  }, [tasks]);

   if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
        <FileText className="h-12 w-12" />
        <h3 className="text-lg font-semibold">No Tasks Found</h3>
        <p className="text-sm">There are no pending or in-progress tasks assigned to you.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row gap-4 pb-4">
      <PriorityColumn 
        title="High" 
        tasks={columns.high} 
        users={users} 
        loggedInUser={loggedInUser} 
        onTaskClick={onTaskClick} 
        onTaskStatusChange={onTaskStatusChange}
        icon={<Flame className="text-red-500"/>}
        className="bg-red-500/10"
      />
      <PriorityColumn 
        title="Medium" 
        tasks={columns.medium} 
        users={users} 
        loggedInUser={loggedInUser} 
        onTaskClick={onTaskClick} 
        onTaskStatusChange={onTaskStatusChange}
        icon={<ChevronsRight className="text-orange-500"/>}
        className="bg-orange-500/10"
      />
      <PriorityColumn 
        title="Low" 
        tasks={columns.low} 
        users={users} 
        loggedInUser={loggedInUser} 
        onTaskClick={onTaskClick} 
        onTaskStatusChange={onTaskStatusChange}
        icon={<ChevronRight className="text-blue-500"/>}
        className="bg-blue-500/10"
      />
    </div>
  );
}

    