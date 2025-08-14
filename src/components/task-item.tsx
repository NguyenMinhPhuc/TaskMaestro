
"use client";

import { useState, useEffect } from 'react';
import type { Task, Priority, User, Status, Project } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Calendar, User as UserIcon, CheckCircle, CircleDashed, Loader, MessageSquare, Edit, PlayCircle, ShieldCheck, Sparkles, ShieldAlert, Clock, CheckCheck, Hand, AlertTriangle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { generateTaskSummary } from '@/app/actions';
import { Card } from './ui/card';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';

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
  onGeneratedSummary: (summary: string) => void;
  onAcceptTask: () => void;
  onConfirmOverdue: () => void;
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

export function TaskItem({ task, assignees, allUsers, allProjects, loggedInUser, onStatusChange, onDelete, onEdit, onConfirm, onUnconfirm, onGeneratedSummary, onAcceptTask, onConfirmOverdue, children }: TaskItemProps) {
  const CurrentStatusIcon = statusConfig[task.status].icon;
  const comments = task.comments || [];
  
  const [progress, setProgress] = useState({ value: 0, tooltip: '', colorClass: 'bg-green-500' });
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);

  const canModify = loggedInUser.role === 'admin' || loggedInUser.role === 'manager';
  const isAssignee = (task.assigneeIds || []).includes(loggedInUser.id);
  const isCreator = task.creatorId === loggedInUser.id;
  const isManagerOfProject = loggedInUser.role === 'admin' || (loggedInUser.managedProjectIds || []).includes(task.projectId);
  
  const hasAccepted = (task.acceptedByIds || []).includes(loggedInUser.id);
  const canGenerateReport = canModify || isAssignee;
  const isLockedForMember = task.isConfirmed && loggedInUser.role === 'member';

  const isPastDue = (() => {
    if (!task.dueDate) return false;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const end = new Date(task.dueDate);
    end.setHours(0, 0, 0, 0);
    return now > end && task.status !== 'completed';
  })();
  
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
        now.setHours(0, 0, 0, 0);

        const start = new Date(task.createdAt);
        start.setHours(0, 0, 0, 0);

        const end = new Date(task.dueDate as string);
        end.setHours(0, 0, 0, 0);

        if (task.status === 'completed') {
            setProgress({ value: 100, tooltip: 'Đã hoàn thành!', colorClass: 'bg-green-500' });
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
        let colorClass = 'bg-green-500';

        if (now > end) {
          const daysOver = Math.ceil((now.getTime() - end.getTime()) / (1000 * 3600 * 24));
          tooltip = daysOver > 0 ? `Quá hạn ${daysOver} ngày` : 'Hôm nay là hạn chót';
          percentage = 100;
          colorClass = 'bg-red-500'; 
        } else {
            const daysLeft = Math.ceil((end.getTime() - now.getTime()) / (1000 * 3600 * 24));
            tooltip = `Còn lại ${daysLeft} ngày`;
            if (percentage > 90) {
                colorClass = 'bg-red-500';
            } else if (percentage > 70) {
                colorClass = 'bg-yellow-500';
            }
        }
        
        setProgress({ value: parseFloat(percentage.toFixed(2)), tooltip, colorClass });
      };

      calculateProgress();
    } else {
        setProgress({ value: 0, tooltip: 'Không có ngày hết hạn', colorClass: 'bg-gray-400' });
    }
  }, [task.createdAt, task.dueDate, task.status]);


  const handleUpdateStatus = (status: Status) => {
    if (isLockedForMember) {
      toast({ 
        variant: "destructive",
        title: "Thao tác bị từ chối", 
        description: "Không thể thay đổi trạng thái. Công việc này đã được quản lý chốt." 
      });
      return;
    };
    try {
      onStatusChange(status);
    } catch {
      toast({ title: "Lỗi", description: "Không thể cập nhật trạng thái công việc.", variant: "destructive" });
    }
  };

  const handleDelete = () => {
    if (isLockedForMember) return;
    try {
      onDelete();
      toast({ title: "Thành công", description: "Công việc đã được xóa." });
    } catch {
      toast({ title: "Lỗi", description: "Không thể xóa công việc.", variant: "destructive" });
    }
  };
  
  const handleAcceptTask = () => {
    if (!isAssignee || hasAccepted) return;
    try {
        onAcceptTask();
        toast({ title: "Thành công", description: "Bạn đã tiếp nhận công việc này." });
    } catch(e) {
        toast({ title: "Lỗi", description: "Không thể tiếp nhận công việc.", variant: "destructive" });
    }
  }

  const handleConfirmOverdue = () => {
    if (!canModify) return;
    try {
      onConfirmOverdue();
      toast({ title: "Thành công", description: "Đã xác nhận công việc bị trễ hạn." });
    } catch (e) {
      toast({ title: "Lỗi", description: "Không thể xác nhận trễ hạn.", variant: "destructive" });
    }
  };

  const handleGenerateSummary = async () => {
    setIsGeneratingSummary(true);
    try {
        const result = await generateTaskSummary(task, assignees);
        if (result.summaryText) {
            onGeneratedSummary(result.summaryText);
            toast({ title: "Đã tạo tóm tắt", description: "Nội dung tóm tắt đã được điền vào khung chat của bạn." });
        } else {
            toast({ title: "Lỗi", description: result.error, variant: "destructive" });
        }
    } catch(e: any) {
        toast({ title: "Lỗi", description: `Không thể tạo báo cáo tóm tắt. ${e.message}`, variant: "destructive" });
    } finally {
        setIsGeneratingSummary(false);
    }
  };

  const handleToggleConfirm = () => {
    if (!canModify) return;
    try {
        if (task.isConfirmed) {
            onUnconfirm();
            toast({ title: "Thành công", description: "Đã gỡ bỏ xác nhận công việc." });
        } else {
            onConfirm();
            toast({ title: "Thành công", description: "Công việc đã được xác nhận." });
        }
    } catch(e) {
        toast({ title: "Lỗi", description: "Không thể thay đổi trạng thái xác nhận.", variant: "destructive" });
    }
  };


  return (
    <AccordionItem value={task.id} className="border-b-0">
        <Card className={cn("transition-colors duration-200 border-2 shadow-sm", isLockedForMember && "bg-muted/50 opacity-70", cardBorderColorClass)}>
       <div className="flex flex-col sm:flex-row items-start gap-3 p-4">
        
        <div className="flex flex-row sm:flex-col items-center gap-2 pt-1 self-stretch">
            <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={isLockedForMember}>
                <Button variant="ghost" size="icon" className={cn("h-6 w-6", statusConfig[task.status].color)}>
                <CurrentStatusIcon className={cn("h-5 w-5", task.status === "in-progress" && "animate-spin")} />
                <span className="sr-only">Đổi trạng thái</span>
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
                            <p>Công việc đã được quản lý xác nhận.</p>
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
                            <p>Công việc đã quá hạn. Nhấn để xác nhận.</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            )}
        </div>
        
        <div className="flex-grow space-y-2 overflow-hidden">
            <div className="flex flex-col sm:flex-row justify-between sm:items-start gap-2">
                <AccordionTrigger className="flex-grow p-0 text-left hover:no-underline [&>svg]:ml-auto">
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
                </AccordionTrigger>
                <div className="flex items-center self-start sm:self-center shrink-0">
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
                 </div>
            </div>
            
            {task.description && (
                <TooltipProvider delayDuration={100}>
                    <Tooltip>
                    <TooltipTrigger asChild>
                        <p className="text-sm text-muted-foreground mt-1 break-words line-clamp-2">
                            {task.description}
                        </p>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs sm:max-w-sm md:max-w-md bg-card text-card-foreground border shadow-lg">
                        <p className="whitespace-pre-wrap">{task.description}</p>
                    </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            )}
            <div className="space-y-2">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 sm:gap-4 text-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                        <PlayCircle className="h-3.5 w-3.5 text-green-500" />
                        <span>{format(new Date(task.createdAt), 'dd/MM/yyyy')}</span>
                    </div>
                    {task.dueDate && (
                        <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-red-500" />
                        <span>{format(new Date(task.dueDate), 'dd/MM/yyyy')}</span>
                        </div>
                    )}
                    {task.estimatedHours && (
                        <div className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 text-blue-500" />
                            <span>{task.estimatedHours} giờ</span>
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
                <div className="flex items-center gap-2">
                     {task.isOverdue && (
                        <Badge variant="destructive" className="capitalize">
                            Trễ Hạn
                        </Badge>
                     )}
                     <Badge variant="outline" className={cn("capitalize", priorityStyles[task.priority])}>
                        {task.priority}
                    </Badge>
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
                                            Giao cho {assignee.name} - 
                                            {(task.acceptedByIds || []).includes(assignee.id) ? ' Đã tiếp nhận' : ' Chưa tiếp nhận'}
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
                                    <p>Chưa giao</p>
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
                                <TooltipContent>
                                    <p>{task.acceptedByIds?.length || 0} trong số {task.assigneeIds.length} người đã tiếp nhận công việc.</p>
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
                                        Tiếp nhận
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>Xác nhận bạn đã thấy công việc này</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    )}
                    {canGenerateReport && (
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-muted-foreground hover:bg-orange-500/10 hover:text-orange-600"
                                        onClick={handleGenerateSummary}
                                        disabled={isGeneratingSummary}
                                    >
                                        {isGeneratingSummary 
                                            ? <Loader className="h-4 w-4 animate-spin"/> 
                                            : <Sparkles className="h-4 w-4" />
                                        }
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>Tạo tóm tắt bằng AI</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    )}
                    {canModify && (
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className={cn(
                                            "h-8 w-8 text-muted-foreground",
                                            task.isConfirmed ? "hover:bg-yellow-500/10 hover:text-yellow-600" : "hover:bg-green-500/10 hover:text-green-600"
                                        )}
                                        onClick={handleToggleConfirm}
                                    >
                                        {task.isConfirmed ? <ShieldAlert className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    {task.isConfirmed ? <p>Gỡ bỏ xác nhận</p> : <p>Chốt công việc</p>}
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    )}
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:bg-blue-500/10 hover:text-blue-600"
                                    onClick={onEdit}
                                    disabled={isLockedForMember}
                                    aria-label={`Chỉnh sửa công việc "${task.text}"`}
                                >
                                    <Edit className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>Chỉnh sửa công việc</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                                    onClick={handleDelete}
                                    disabled={isLockedForMember}
                                    aria-label={`Xóa công việc "${task.text}"`}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>Xóa công việc</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                 </div>
            </div>
        </div>
      </div>
      </Card>
      <AccordionContent>
        <div className="px-4 pb-4">{children}</div>
      </AccordionContent>
    </AccordionItem>
  );
}

    