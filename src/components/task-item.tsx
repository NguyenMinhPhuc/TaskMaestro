"use client";

import type { Task, Priority, User } from "@/lib/types";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Calendar, User as UserIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface TaskItemProps {
  task: Task;
  assignee?: User;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
}

const priorityStyles: Record<Priority, string> = {
  high: "bg-red-500/20 text-red-700 border-red-500/50 hover:bg-red-500/30 dark:text-red-300",
  medium: "bg-orange-500/20 text-orange-700 border-orange-500/50 hover:bg-orange-500/30 dark:text-orange-300",
  low: "bg-blue-500/20 text-blue-700 border-blue-500/50 hover:bg-blue-500/30 dark:text-blue-300",
};

export function TaskItem({ task, assignee, onToggle, onDelete }: TaskItemProps) {
  return (
    <div className="flex items-center gap-4 p-4 rounded-lg bg-card hover:bg-secondary/50 transition-colors duration-200 group">
      <Checkbox
        id={`task-${task.id}`}
        checked={task.completed}
        onCheckedChange={() => onToggle(task.id)}
        className="h-5 w-5"
        aria-label={`Mark task "${task.text}" as ${task.completed ? 'incomplete' : 'complete'}`}
      />
      <div className="flex-grow">
        <p className={cn(
          "font-medium transition-colors",
          task.completed && "line-through text-muted-foreground"
        )}>
          {task.text}
        </p>
        {task.dueDate && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
            <Calendar className="h-3.5 w-3.5" />
            <span>{new Date(task.dueDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}</span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Badge variant="outline" className={cn("hidden sm:inline-flex capitalize", priorityStyles[task.priority])}>
          {task.priority}
        </Badge>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Avatar className="h-8 w-8">
                {assignee?.avatar && <AvatarImage src={assignee.avatar} alt={assignee.name} />}
                <AvatarFallback>
                  {assignee ? assignee.name.charAt(0).toUpperCase() : <UserIcon className="h-4 w-4 text-muted-foreground" />}
                </AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent>
              <p>{assignee ? `Assigned to ${assignee.name}`: "Unassigned"}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => onDelete(task.id)}
          aria-label={`Delete task "${task.text}"`}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}