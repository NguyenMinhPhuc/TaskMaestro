
"use client";

import type { Task, Priority, User, Status } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Calendar, User as UserIcon, CheckCircle, CircleDashed, Loader, MessageSquare, Edit } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";

interface TaskItemProps {
  task: Task;
  assignees: User[];
  canModify: boolean;
  onStatusChange: (status: Status) => void;
  onDelete: () => void;
  onEdit: () => void;
  children: React.ReactNode;
}

const priorityStyles: Record<Priority, string> = {
  high: "bg-red-500/20 text-red-700 border-red-500/50 hover:bg-red-500/30 dark:text-red-300",
  medium: "bg-orange-500/20 text-orange-700 border-orange-500/50 hover:bg-orange-500/30 dark:text-orange-300",
  low: "bg-blue-500/20 text-blue-700 border-blue-500/50 hover:bg-blue-500/30 dark:text-blue-300",
};

const statusConfig: Record<Status, { label: string; icon: React.ElementType; color: string }> = {
  pending: { label: "Pending", icon: CircleDashed, color: "text-gray-500" },
  "in-progress": { label: "In Progress", icon: Loader, color: "text-blue-500" },
  completed: { label: "Completed", icon: CheckCircle, color: "text-green-500" },
};

export function TaskItem({ task, assignees, canModify, onStatusChange, onDelete, onEdit, children }: TaskItemProps) {
  const CurrentStatusIcon = statusConfig[task.status].icon;
  const comments = task.comments || [];

  const handleUpdateStatus = (status: Status) => {
    try {
      onStatusChange(status);
    } catch {
      toast({ title: "Error", description: "Failed to update task status.", variant: "destructive" });
    }
  };

  const handleDelete = () => {
    try {
      onDelete();
      toast({ title: "Success", description: "Task deleted successfully." });
    } catch {
      toast({ title: "Error", description: "Failed to delete task.", variant: "destructive" });
    }
  };

  return (
    <AccordionItem value={task.id} className="border-b-0">
      <div className="flex items-center gap-4 p-4 rounded-lg bg-card hover:bg-secondary/50 transition-colors duration-200 group">
        
        {/* Status Changer */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className={cn("h-6 w-6", statusConfig[task.status].color)}>
              <CurrentStatusIcon className={cn("h-5 w-5", task.status === "in-progress" && "animate-spin")} />
              <span className="sr-only">Change status</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {(Object.keys(statusConfig) as Status[]).map((status) => {
              const StatusIcon = statusConfig[status].icon;
              return (
                <DropdownMenuItem key={status} onSelect={() => handleUpdateStatus(status)}>
                  <StatusIcon className={cn("mr-2 h-4 w-4", statusConfig[status].color)} />
                  <span>{statusConfig[status].label}</span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Task Content */}
        <AccordionTrigger className="flex-grow p-0 hover:no-underline">
            <div className="text-left">
                <p
                    className={cn(
                    "font-medium transition-colors",
                    task.status === "completed" && "line-through text-muted-foreground"
                    )}
                >
                    {task.text}
                </p>
                {task.dueDate && (
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{new Date(task.dueDate).toLocaleDateString(undefined, { timeZone: "UTC" })}</span>
                    </div>
                )}
            </div>
        </AccordionTrigger>


        {/* Right-side controls */}
        <div className="flex items-center gap-2">
           <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:bg-accent/80 hover:text-accent-foreground rounded-full"
                >
                <div className="relative">
                    <MessageSquare className="h-4 w-4" />
                    {comments.length > 0 && (
                        <span className="absolute -top-2 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs">
                        {comments.length}
                        </span>
                    )}
                </div>
            </Button>

          <Badge variant="outline" className={cn("hidden sm:inline-flex capitalize", priorityStyles[task.priority])}>
            {task.priority}
          </Badge>

          <div className="flex items-center -space-x-2">
            {assignees.length > 0 ? (
                assignees.map(assignee => (
                    <TooltipProvider key={assignee.id}>
                        <Tooltip>
                        <TooltipTrigger asChild>
                            <Avatar className="h-8 w-8 border-2 border-background">
                            <AvatarImage src={assignee.avatar} alt={assignee.name} />
                            <AvatarFallback>{assignee.name.charAt(0).toUpperCase()}</AvatarFallback>
                            </Avatar>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>Giao cho {assignee.name}</p>
                        </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                ))
            ) : (
                 <TooltipProvider>
                    <Tooltip>
                    <TooltipTrigger asChild>
                         <Avatar className="h-8 w-8 border-2 border-background bg-muted">
                            <AvatarFallback>
                                <UserIcon className="h-4 w-4 text-muted-foreground" />
                            </AvatarFallback>
                         </Avatar>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>Chưa giao</p>
                    </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            )}
           </div>

          {canModify && (
            <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:bg-blue-500/10 hover:text-blue-600"
                    onClick={onEdit}
                    aria-label={`Edit task "${task.text}"`}
                >
                    <Edit className="h-4 w-4" />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={handleDelete}
                    aria-label={`Delete task "${task.text}"`}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </div>
          )}
        </div>
      </div>

      {/* Accordion Content for Comments */}
      <AccordionContent>
        <div className="pl-16 pr-6 pb-4">{children}</div>
      </AccordionContent>
    </AccordionItem>
  );
}
