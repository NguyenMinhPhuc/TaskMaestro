
"use client";

import type { Task, User, Priority, Status } from '@/lib/types';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Calendar, User as UserIcon, Clock, MoreVertical, CircleDashed, Loader, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui/dropdown-menu';
import { Button } from './ui/button';

const priorityStyles: Record<Priority, string> = {
  high: "bg-red-500/20 text-red-700 border-red-500/50 hover:bg-red-500/30 dark:text-red-300",
  medium: "bg-orange-500/20 text-orange-700 border-orange-500/50 hover:bg-orange-500/30 dark:text-orange-300",
  low: "bg-blue-500/20 text-blue-700 border-blue-500/50 hover:bg-blue-500/30 dark:text-blue-300",
};

const statusOptions: Record<Status, { label: string; icon: React.ElementType }> = {
    pending: { label: "Pending", icon: CircleDashed },
    "in-progress": { label: "In Progress", icon: Loader },
    completed: { label: "Completed", icon: CheckCircle },
};


interface TaskKanbanCardProps {
  task: Task;
  assignees: User[];
  loggedInUser: User;
  onClick: () => void;
  onStatusChange: (status: Status) => void;
}

export function TaskKanbanCard({ task, assignees, loggedInUser, onClick, onStatusChange }: TaskKanbanCardProps) {
  const isPastDue = task.dueDate && new Date(task.dueDate) < new Date() && task.status !== 'completed';

  const isAssignee = (task.assigneeIds || []).includes(loggedInUser.id);
  const isCreator = task.creatorId === loggedInUser.id;
  const isManagerOfProject = loggedInUser.role === 'admin' || (loggedInUser.managedProjectIds || []).includes(task.projectId);
  
  const cardBorderColorClass = (() => {
    if (isAssignee) return 'border-yellow-400/80 hover:border-yellow-400'; // Assigned to me -> yellow
    if (isCreator) return 'border-red-400/80 hover:border-red-400'; // Created by me -> red
    if (isManagerOfProject) return 'border-green-400/80 hover:border-green-400'; // In a project I manage -> green
    return 'border-transparent'; // Default
  })();

  const isLockedForMember = task.isConfirmed && loggedInUser.role === 'member';

  return (
    <Card 
      onClick={onClick}
      className={cn(
        "cursor-pointer hover:shadow-md border-2 transition-all",
        task.status === 'completed' && "opacity-70",
        cardBorderColorClass
      )}
    >
      <CardContent className="p-3 space-y-2">
        <div className="flex justify-between items-start gap-2">
          <p className={cn(
              "font-semibold leading-tight flex-1", 
              task.status === 'completed' && "line-through text-muted-foreground"
              )}
          >
            {task.text}
          </p>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">More options</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                {Object.entries(statusOptions)
                  .filter(([key]) => key !== task.status)
                  .map(([status, {label, icon: Icon}]) => (
                    <DropdownMenuItem 
                      key={status} 
                      onSelect={() => onStatusChange(status as Status)}
                      disabled={isLockedForMember}
                    >
                      <Icon className="mr-2"/>
                      <span>Move to {label}</span>
                    </DropdownMenuItem>
                  ))
                }
            </DropdownMenuContent>
          </DropdownMenu>
        </div>


        <div className="flex items-center justify-between">
          <Badge variant="outline" className={cn("capitalize", priorityStyles[task.priority])}>
            {task.priority}
          </Badge>

          <div className="flex items-center -space-x-2">
            {assignees.length > 0 ? (
                assignees.map(assignee => (
                    <TooltipProvider key={assignee.id}>
                        <Tooltip>
                        <TooltipTrigger asChild>
                            <Avatar className="h-6 w-6 border-2 border-background">
                                <AvatarImage src={assignee.avatar} alt={assignee.name} />
                                <AvatarFallback>{assignee.name.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>Assigned to {assignee.name}</p>
                        </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                ))
            ) : (
                <TooltipProvider>
                    <Tooltip>
                    <TooltipTrigger asChild>
                        <Avatar className="h-6 w-6 border-2 border-background bg-muted">
                            <AvatarFallback>
                                <UserIcon className="h-3 w-3 text-muted-foreground" />
                            </AvatarFallback>
                        </Avatar>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Unassigned</p>
                    </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            )}
            </div>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
          <div className={cn("flex items-center gap-1", isPastDue && "text-destructive")}>
            {task.dueDate && (
              <>
                <Calendar className="h-3 w-3" />
                <span>{format(new Date(task.dueDate), 'dd/MM', { locale: enUS })}</span>
              </>
            )}
          </div>
           {task.estimatedHours && (
                <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{task.estimatedHours} hours</span>
                </div>
            )}
        </div>
      </CardContent>
    </Card>
  );
}
