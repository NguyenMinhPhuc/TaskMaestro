
"use client";

import { useState, useEffect } from 'react';
import type { Task, Priority, User, Status, Project } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Calendar, User as UserIcon, CheckCircle, CircleDashed, Loader, MessageSquare, Edit, PlayCircle, ShieldCheck, ShieldAlert, Clock, CheckCheck, Hand, AlertTriangle, MoreVertical, ChevronDown, Link as LinkIcon, Send, Paperclip } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { Card } from './ui/card';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';

interface TaskItemProps {
  task: Task;
  assignees: User[];
  allUsers: Record<string, User>;
  allProjects: Project[];
  loggedInUser: User;
  onStatusChange: (status: Status) => void;
  onDelete: () => void;
  onEdit: () => void;
  onConfirm: () => void;
  onUnconfirm: () => void;
  onAcceptTask: () => void;
  onConfirmOverdue: () => void;
  onCommentSubmit: (commentData: Omit<import('./task-comments').Comment, 'id' | 'createdAt' | 'likes' | 'userId' | 'userName' | 'userAvatar'>) => void;
  children?: React.ReactNode; // Make children optional
  isCollapsible?: boolean; // Control rendering of trigger/content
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

function formatDescription(text: string = ''): string {
    const lines = text.split('\n');
    let html = '';
    let inUl = false;
    let inOl = false;

    const formatInline = (line: string) => {
        return line
            .replace(/\*\*(.*?)\*\*|__(.*?)__/g, '<strong>$1$2</strong>')
            .replace(/\*(.*?)\*|_(.*?)_/g, '<em>$1$2</em>')
            .replace(/~~(.*?)~~/g, '<del>$1</del>')
            .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">$1</a>');
    };

    lines.forEach(line => {
        const trimmedLine = line.trim();

        // Close any open lists if the current line is not a list item
        const isListItem = /^\s*(\*|-|\d+\.)\s/.test(line);
        if (!isListItem) {
            if (inUl) { html += '</ul>'; inUl = false; }
            if (inOl) { html += '</ol>'; inOl = false; }
        }

        // Headings
        if (trimmedLine.startsWith('### ')) {
            html += `<h3 class="text-md font-semibold mt-2">${formatInline(trimmedLine.substring(4))}</h3>`;
        } else if (trimmedLine.startsWith('## ')) {
            html += `<h2 class="text-lg font-semibold mt-3 border-b pb-1">${formatInline(trimmedLine.substring(3))}</h2>`;
        } else if (trimmedLine.startsWith('# ')) {
            html += `<h1 class="text-xl font-bold mt-4 border-b pb-2">${formatInline(trimmedLine.substring(2))}</h1>`;
        }
        // Unordered List
        else if (trimmedLine.startsWith('* ') || trimmedLine.startsWith('- ')) {
            if (inOl) { html += '</ol>'; inOl = false; }
            if (!inUl) { html += '<ul>'; inUl = true; }
            html += `<li>${formatInline(trimmedLine.substring(2))}</li>`;
        } 
        // Ordered List
        else if (/^\d+\.\s/.test(trimmedLine)) {
            if (inUl) { html += '</ul>'; inOl = false; }
            if (!inOl) { html += '<ol>'; inOl = true; }
            html += `<li>${formatInline(trimmedLine.replace(/^\d+\.\s/, ''))}</li>`;
        } 
        // Paragraphs
        else if (trimmedLine) {
            html += `<p>${formatInline(line)}</p>`;
        }
    });

    if (inUl) html += '</ul>';
    if (inOl) html += '</ol>';

    return html;
}

export function TaskItemContent({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-muted/30 rounded-b-lg">
      <div className="px-4 pb-4">{children}</div>
    </div>
  );
}


export function TaskItem({ task, assignees, allUsers, allProjects, loggedInUser, onStatusChange, onDelete, onEdit, onConfirm, onUnconfirm, onAcceptTask, onConfirmOverdue, onCommentSubmit, children, isCollapsible = true }: TaskItemProps) {
  const CurrentStatusIcon = statusConfig[task.status].icon;
  const comments = task.comments || [];
  
  const [progress, setProgress] = useState({ value: 0, tooltip: '', colorClass: 'bg-green-500' });
  const [isDescriptionVisible, setIsDescriptionVisible] = useState(false);
  const [needsAcceptanceWarning, setNeedsAcceptanceWarning] = useState(false);

  const canModify = loggedInUser.role === 'admin' || loggedInUser.role === 'manager';
  const isAssignee = (task.assigneeIds || []).includes(loggedInUser.id);
  const isCreator = task.creatorId === loggedInUser.id;
  const isManagerOfProject = loggedInUser.role === 'admin' || (loggedInUser.managedProjectIds || []).includes(task.projectId);
  
  const hasAccepted = (task.acceptedByIds || []).includes(loggedInUser.id);
  const isLockedForMember = task.isConfirmed && loggedInUser.role === 'member';

  const isPastDue = (() => {
    if (!task.dueDate) return false;
    const now = new Date();
    const end = new Date(task.dueDate);
    end.setHours(23, 59, 59, 999);
    return now > end && task.status !== 'completed';
  })();
  
  useEffect(() => {
    const TWELVE_HOURS_IN_MS = 12 * 60 * 60 * 1000;
    const timeSinceCreation = new Date().getTime() - new Date(task.createdAt).getTime();

    const warning =
      isAssignee &&
      !hasAccepted &&
      timeSinceCreation > TWELVE_HOURS_IN_MS;

    setNeedsAcceptanceWarning(warning);

    // This effect only needs to run once or when dependencies change.
    // The animation is handled by CSS.
  }, [task.createdAt, isAssignee, hasAccepted]);


  const cardBorderColorClass = (() => {
    if (isAssignee) return 'border-yellow-400/80 hover:border-yellow-400'; // Assigned to me -> yellow
    if (isCreator) return 'border-red-400/80 hover:border-red-400'; // Created by me -> red
    if (isManagerOfProject) return 'border-green-400/80 hover:border-green-400'; // In a project I manage -> green
    return 'border-transparent'; // Default
  })();


  useEffect(() => {
    if (task.dueDate && task.createdAt) {
      const calculateProgress = () => {
        const now = new Date();
        const start = new Date(task.createdAt);
        const end = new Date(task.dueDate as string);
        end.setHours(23, 59, 59, 999); // Set due date to the end of the day

        if (task.status === 'completed') {
            setProgress({ value: 100, tooltip: 'Completed!', colorClass: 'bg-blue-500' });
            return;
        }
        
        const totalDuration = end.getTime() - start.getTime();
        const elapsedDuration = now.getTime() - start.getTime();

        let percentage = 0;
        if (totalDuration > 0) {
            percentage = Math.min(100, (elapsedDuration / totalDuration) * 100);
        } else if (now.getTime() >= end.getTime()) {
            percentage = 100;
        }

        let tooltip = '';
        let colorClass = 'bg-green-500'; // Default: In Progress
        const hour_in_ms = 1000 * 3600;
        const hoursLeft = (end.getTime() - now.getTime()) / hour_in_ms;


        if (now > end) {
          const hoursOver = Math.ceil((now.getTime() - end.getTime()) / hour_in_ms);
          tooltip = hoursOver > 0 ? `${hoursOver} hours overdue` : 'Due now';
          percentage = 100;
          colorClass = 'bg-orange-500'; // Overdue
        } else {
            tooltip = `${Math.ceil(hoursLeft)} hours remaining`;
            if (hoursLeft <= 12) {
                colorClass = 'bg-yellow-500'; // Nearing due date
            }
        }
        
        setProgress({ value: parseFloat(percentage.toFixed(2)), tooltip, colorClass });
      };

      calculateProgress();
    } else {
        setProgress({ value: 0, tooltip: 'No due date', colorClass: 'bg-gray-400' });
    }
  }, [task.createdAt, task.dueDate, task.status]);


  const handleUpdateStatus = (status: Status) => {
    if (isLockedForMember) {
      toast({ 
        variant: "destructive",
        title: "Action denied", 
        description: "Cannot change status. This task has been confirmed by a manager." 
      });
      return;
    };
    try {
      onStatusChange(status);
    } catch {
      toast({ title: "Error", description: "Could not update task status.", variant: "destructive" });
    }
  };

  const handleDelete = () => {
    if (isLockedForMember) return;
    try {
      onDelete();
      toast({ title: "Success", description: "Task has been deleted." });
    } catch {
      toast({ title: "Error", description: "Could not delete task.", variant: "destructive" });
    }
  };
  
  const handleAcceptTask = () => {
    if (!isAssignee || hasAccepted) return;
    try {
        onAcceptTask();
        toast({ title: "Success", description: "You have accepted this task." });
    } catch(e) {
        toast({ title: "Error", description: "Could not accept task.", variant: "destructive" });
    }
  }

  const handleConfirmOverdue = () => {
    if (!canModify) return;
    try {
      onConfirmOverdue();
      toast({ title: "Success", description: "Task confirmed as overdue." });
    } catch (e) {
      toast({ title: "Error", description: "Could not confirm overdue status.", variant: "destructive" });
    }
  };

  const handleToggleConfirm = () => {
    if (!canModify) return;
    try {
        if (task.isConfirmed) {
            onUnconfirm();
            toast({ title: "Success", description: "Task confirmation has been removed." });
        } else {
            onConfirm();
            toast({ title: "Success", description: "Task has been confirmed." });
        }
    } catch(e) {
        toast({ title: "Error", description: "Could not change confirmation status.", variant: "destructive" });
    }
  };

    const acceptedUsers = assignees.filter(u => (task.acceptedByIds || []).includes(u.id));
    const notAcceptedUsers = assignees.filter(u => !(task.acceptedByIds || []).includes(u.id));
    const submitterIds = new Set((task.comments || []).filter(c => c.linkUrl).map(c => c.userId));
    
    const handleRemind = () => {
        if (notAcceptedUsers.length === 0) return;

        const mentionText = notAcceptedUsers.map(u => `@${u.name}`).join(' ');
        const commentText = `${mentionText} please acknowledge this task.`;
        
        onCommentSubmit({ text: commentText });
        toast({ title: "Reminder Sent", description: "A comment has been posted to remind members." });
    };

    const TaskItemHeader = (
        <Card className={cn(
            "transition-colors duration-200 border-2 shadow-sm rounded-b-none", 
            isLockedForMember && "bg-muted/50 opacity-70", 
            needsAcceptanceWarning ? 'animate-pulse-border-warning' : cardBorderColorClass,
            isCollapsible ? "rounded-b-none" : "rounded-b-lg"
        )}>
           <div className="flex flex-col sm:flex-row items-start gap-3 p-4">
            
            <div className="flex flex-row sm:flex-col items-center gap-2 pt-1 self-stretch">
                <DropdownMenu>
                <DropdownMenuTrigger asChild disabled={isLockedForMember}>
                    <Button variant="ghost" size="icon" className={cn("h-6 w-6", statusConfig[task.status].color)}>
                    <CurrentStatusIcon className={cn("h-5 w-5", task.status === "in-progress" && "animate-spin")} />
                    <span className="sr-only">Change Status</span>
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
                {task.isConfirmed && (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger>
                                <ShieldCheck className="h-5 w-5 text-green-600" />
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>This task has been confirmed by a manager.</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )}
                 {isPastDue && !task.isOverdue && canModify && (
                     <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-6 w-6 text-yellow-500 hover:text-yellow-600" onClick={handleConfirmOverdue}>
                                    <AlertTriangle className="h-5 w-5" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>Task is overdue. Click to confirm.</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )}
            </div>
            
            <div className="flex-grow space-y-2 overflow-hidden">
                <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-2">
                     <div className="flex-grow">
                        <p
                            className={cn(
                            "font-medium break-words",
                            task.status === "completed" && "line-through text-muted-foreground",
                            task.isConfirmed && "font-bold"
                            )}
                        >
                            {task.text}
                        </p>
                    </div>
                    <div className="flex items-center self-start sm:self-center shrink-0">
                        {isCollapsible ? (
                            <AccordionTrigger className="flex-grow p-0 hover:no-underline [&>svg]:ml-auto">
                                <div
                                    className="relative flex items-center justify-center h-8 w-8 text-muted-foreground"
                                    >
                                    <MessageSquare className="h-4 w-4" />
                                    {comments.length > 0 && (
                                        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs">
                                        {comments.length}
                                        </span>
                                    )}
                                </div>
                            </AccordionTrigger>
                        ) : null}
                     </div>
                </div>

                {task.description && (
                    <div>
                        <Button variant="link" size="sm" onClick={() => setIsDescriptionVisible(!isDescriptionVisible)} className="p-0 h-auto text-muted-foreground">
                            {isDescriptionVisible ? 'Hide' : 'Show'} description
                            <ChevronDown className={cn("h-4 w-4 ml-1 transition-transform", isDescriptionVisible && "rotate-180")} />
                        </Button>
                        {isDescriptionVisible && (
                             <div
                                className="mt-2 text-sm text-muted-foreground prose prose-sm dark:prose-invert max-w-none p-3 rounded-md bg-secondary markdown-content"
                                dangerouslySetInnerHTML={{ __html: formatDescription(task.description) }}
                             />
                        )}
                    </div>
                )}
                
                <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                            <PlayCircle className="h-3.5 w-3.5 text-green-500" />
                            <span>{format(new Date(task.createdAt), 'MM/dd/yyyy')}</span>
                        </div>
                        {task.dueDate && (
                            <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-red-500" />
                            <span>{format(new Date(task.dueDate), 'MM/dd/yyyy')}</span>
                            </div>
                        )}
                        {task.estimatedHours && (
                            <div className="flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5 text-blue-500" />
                                <span>{task.estimatedHours} hours</span>
                            </div>
                        )}
                    </div>
                    {task.dueDate && task.createdAt && (
                        <div className="pt-1 group flex items-center gap-2">
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild className="w-full">
                                         <Progress value={progress.value} indicatorClassName={progress.colorClass} className="h-2" />
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{progress.tooltip}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                            <span className="text-xs font-medium text-muted-foreground w-12 text-right">
                                {progress.value.toFixed(2)}%
                            </span>
                        </div>
                    )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex items-center gap-2 flex-wrap">
                         {task.isOverdue && (
                            <Badge variant="destructive" className="capitalize">
                                Overdue
                            </Badge>
                         )}
                         <Badge variant="outline" className={cn("capitalize", priorityStyles[task.priority])}>
                            {task.priority}
                        </Badge>
                        {task.links && task.links.length > 0 && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm" className="h-7 text-xs">
                                        <LinkIcon className="mr-1.5" />
                                        {task.links.length} Link(s)
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="start">
                                    <DropdownMenuLabel>Attached Links</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    {task.links.map(link => (
                                        <DropdownMenuItem key={link.id} asChild>
                                            <a href={link.url} target="_blank" rel="noopener noreferrer" className="cursor-pointer">
                                                {link.title}
                                            </a>
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                         <div className="flex items-center -space-x-2">
                            {assignees.length > 0 ? (
                                assignees.map(assignee => (
                                    <TooltipProvider key={assignee.id}>
                                        <Tooltip>
                                        <TooltipTrigger asChild>
                                            <div className="relative">
                                                <Avatar className="h-6 w-6 border-2 border-background">
                                                    <AvatarImage src={assignee.avatar} alt={assignee.name} />
                                                    <AvatarFallback>{assignee.name.charAt(0).toUpperCase()}</AvatarFallback>
                                                </Avatar>
                                                {(task.acceptedByIds || []).includes(assignee.id) && (
                                                    <div className="absolute -bottom-1 -right-1 bg-background rounded-full p-px">
                                                        <CheckCheck className="h-2.5 w-2.5 text-green-600" />
                                                    </div>
                                                )}
                                            </div>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>
                                                Assigned to {assignee.name} - 
                                                {(task.acceptedByIds || []).includes(assignee.id) ? ' Accepted' : ' Not Accepted'}
                                            </p>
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
                        {assignees.length > 0 && (
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Badge variant="secondary" className="ml-2">
                                            {task.acceptedByIds?.length || 0}/{task.assigneeIds.length}
                                        </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent className="p-2">
                                         <div className="text-xs">
                                            <p className="font-semibold">Accepted:</p>
                                            {acceptedUsers.length > 0 ? (
                                                <ul className="list-disc list-inside">
                                                    {acceptedUsers.map(u => (
                                                        <li key={u.id} className="flex items-center gap-2">
                                                            <span>{u.name}</span>
                                                            {submitterIds.has(u.id) && (
                                                                <TooltipProvider>
                                                                    <Tooltip>
                                                                        <TooltipTrigger>
                                                                            <Badge variant="outline" className="px-1 py-0 text-green-600 border-green-500/50">
                                                                                <Paperclip className="h-2.5 w-2.5"/>
                                                                                Submitted
                                                                            </Badge>
                                                                        </TooltipTrigger>
                                                                        <TooltipContent>
                                                                            <p>This member has submitted a report.</p>
                                                                        </TooltipContent>
                                                                    </Tooltip>
                                                                </TooltipProvider>
                                                            )}
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : <p>None</p>}
                                            
                                            <p className="font-semibold mt-2">Not Accepted:</p>
                                            {notAcceptedUsers.length > 0 ? (
                                                <div className="space-y-1">
                                                    <ul className="list-disc list-inside">
                                                        {notAcceptedUsers.map(u => <li key={u.id}>{u.name}</li>)}
                                                    </ul>
                                                    {canModify && (
                                                        <Button size="xs" variant="outline" className="h-6 mt-2 w-full" onClick={handleRemind}>
                                                            <Send className="mr-2"/>
                                                            Remind
                                                        </Button>
                                                    )}
                                                </div>
                                            ) : <p>None</p>}
                                        </div>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        )}
                    </div>

                     <div className="flex items-center">
                        {isAssignee && !hasAccepted && !isLockedForMember && (
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-8 mr-2"
                                            onClick={handleAcceptTask}
                                        >
                                            <Hand className="mr-2 h-4 w-4" />
                                            Accept
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>Acknowledge you have seen this task</p>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        )}
                        
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
                                <MoreVertical />
                                <span className="sr-only">More Options</span>
                              </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Task Options</DropdownMenuLabel>
                            <DropdownMenuSeparator/>
                            <DropdownMenuItem onClick={onEdit} disabled={isLockedForMember}>
                                <Edit className="mr-2 h-4 w-4" />
                                <span>Edit</span>
                            </DropdownMenuItem>
                            {canModify && (
                                 <DropdownMenuItem onClick={handleToggleConfirm}>
                                    {task.isConfirmed ? <ShieldAlert className="mr-2 h-4 w-4" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                                    <span>{task.isConfirmed ? "Unconfirm Task" : "Confirm Task"}</span>
                                </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator/>
                            <DropdownMenuItem onClick={handleDelete} disabled={isLockedForMember} className="text-destructive focus:bg-destructive/10 focus:text-destructive">
                                <Trash2 className="mr-2 h-4 w-4" />
                                <span>Delete Task</span>
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>

                     </div>
                </div>
            </div>
          </div>
        </Card>
    );

    if (isCollapsible) {
        return (
            <AccordionItem value={task.id} className="border-b-0">
                {TaskItemHeader}
                <AccordionContent className="bg-muted/30 rounded-b-lg">
                    <div className="px-4 pb-4">{children}</div>
                </AccordionContent>
            </AccordionItem>
        );
    }
    
    return TaskItemHeader;
}
