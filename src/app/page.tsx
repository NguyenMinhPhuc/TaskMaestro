
"use client";

import { useState, useEffect, useMemo } from "react";
import type { Task, User, Project } from "@/lib/types";
import { TaskList } from "@/components/task-list";
import { TaskForm } from "@/components/task-form";
import { TaskFilters, type FilterState } from "@/components/task-filters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BarChart2, FolderKanban, LogOut, UserCog, PlusCircle, Pencil, Upload, Menu, KeyRound, Briefcase, ListTodo, CircleDashed, Loader, CheckCircle, LayoutGrid, List, ChevronDown, Info, UserCheck, Columns } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";
import { useData } from "@/hooks/use-data";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ChangePasswordForm } from "@/components/change-password-form";
import { TaskKanbanBoard } from "@/components/task-kanban-board";
import { cn } from "@/lib/utils";
import { TaskDetailsDialog } from "@/components/task-details-dialog";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { TaskPriorityBoard } from "@/components/task-priority-board";


type ViewMode = 'list' | 'kanban';
type MyTasksViewMode = 'list' | 'priority-board';

export default function Home() {
  const { signOut } = useAuth();
  const { loggedInUser, tasks, users, projects, addTask, editTask, deleteTask, addCommentToTask, deleteComment, toggleCommentLike, listenToTasks, dataLoading, editUser, acceptTask, confirmTaskOverdue } = useData();
  const { toast } = useToast();
  
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [isPasswordFormOpen, setIsPasswordFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isAvatarPopoverOpen, setIsAvatarPopoverOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [myTasksViewMode, setMyTasksViewMode] = useState<MyTasksViewMode>('list');
  const [taskToView, setTaskToView] = useState<Task | null>(null);
  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [isMyTasksOpen, setIsMyTasksOpen] = useState(true);


  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    status: "all",
  });

  const userProjects = useMemo(() => {
    if (!loggedInUser) return [];
    if (loggedInUser.role === 'admin') return projects;
    // For manager and member, show all projects they are associated with (managed or member)
    const visibleProjectIds = new Set([
        ...(loggedInUser.managedProjectIds || []), 
        ...(loggedInUser.projectIds || [])
    ]);
    return projects.filter(p => visibleProjectIds.has(p.id));
  }, [projects, loggedInUser]);
  

  useEffect(() => {
    if (userProjects.length > 0 && !activeProjectId) {
        const storedActiveProjectId = localStorage.getItem(`activeProjectId_${loggedInUser?.id}`);
        if (storedActiveProjectId && userProjects.some(p => p.id === storedActiveProjectId)) {
            setActiveProjectId(storedActiveProjectId);
        } else if (userProjects.length > 0) {
            setActiveProjectId(userProjects[0].id);
        }
    } else if (userProjects.length === 0) {
        setActiveProjectId(null);
    }
  }, [userProjects, activeProjectId, loggedInUser?.id]);

  useEffect(() => {
    if (activeProjectId && loggedInUser) {
      localStorage.setItem(`activeProjectId_${loggedInUser.id}`, activeProjectId);
      const unsubscribe = listenToTasks(activeProjectId);
      return () => unsubscribe();
    }
  }, [activeProjectId, loggedInUser]);

  useEffect(() => {
    const savedViewMode = localStorage.getItem('viewMode') as ViewMode;
    if (savedViewMode) {
      setViewMode(savedViewMode);
    } else if (window.innerWidth < 768) {
      setViewMode('kanban');
    } else {
      setViewMode('list');
    }
  }, []);

  const handleSetViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('viewMode', mode);
  }

  const handleLogout = async () => {
    await signOut();
    // The RootLayout will handle showing the login page automatically.
  };
  
  const allUsersMap = useMemo(() => {
    return users.reduce((acc, user) => {
        acc[user.id] = user;
        return acc;
    }, {} as Record<string, User>);
  }, [users]);

  const tasksForRole = useMemo(() => {
    if (!activeProjectId || !loggedInUser) return [];
    
    const tasksForProject = tasks.filter(task => task.projectId === activeProjectId);

    // Admins see all tasks in the project.
    if (loggedInUser.role === 'admin') {
      return tasksForProject;
    }

    const isManagerOfCurrentProject = (loggedInUser.managedProjectIds || []).includes(activeProjectId);
    
    // Managers of the current project see all tasks.
    if (loggedInUser.role === 'manager' && isManagerOfCurrentProject) {
      return tasksForProject;
    }

    // Members (and Managers in projects they don't manage) only see tasks assigned to them.
    return tasksForProject.filter(task => (task.assigneeIds || []).includes(loggedInUser.id));

  }, [tasks, activeProjectId, loggedInUser]);


  const filteredTasks = useMemo(() => {
    let tasksToFilter = tasksForRole.filter(task => {
      const keywordMatch = task.text
        .toLowerCase()
        .includes(filters.keyword.toLowerCase());
      const statusMatch = filters.status === "all" || filters.status === task.status;
      return keywordMatch && statusMatch;
    });

    // Sort tasks based on color-coded priority
    if (loggedInUser) {
        const getTaskSortScore = (task: Task): number => {
            const isAssignee = (task.assigneeIds || []).includes(loggedInUser.id);
            if (isAssignee) return 1; // Yellow

            const isCreator = task.creatorId === loggedInUser.id;
            if (isCreator) return 2; // Red

            const isManagerOfProject = loggedInUser.role === 'admin' || (loggedInUser.managedProjectIds || []).includes(task.projectId);
            if (isManagerOfProject) return 3; // Green

            return 4; // Default
        };
        
        tasksToFilter.sort((a, b) => {
            const scoreA = getTaskSortScore(a);
            const scoreB = getTaskSortScore(b);
            if (scoreA !== scoreB) {
                return scoreA - scoreB;
            }
            // If scores are the same, sort by creation date (newest first)
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
    }


    return tasksToFilter;
  }, [tasksForRole, filters, loggedInUser]);

  const myAssignedTasks = useMemo(() => {
    if (!loggedInUser) return [];
    // Get all non-completed tasks assigned to the user from all projects they are in.
    return tasks
      .filter(task => 
        (task.assigneeIds || []).includes(loggedInUser.id) && 
        task.status !== 'completed'
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [tasks, loggedInUser]);

  const taskCounts = useMemo(() => {
    return tasksForRole.reduce(
      (acc, task) => {
        acc[task.status]++;
        acc.all++;
        return acc;
      },
      { all: 0, pending: 0, 'in-progress': 0, completed: 0 }
    );
  }, [tasksForRole]);
  
  const summaryStats = useMemo(() => {
    if (!loggedInUser || (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager')) {
      return null;
    }

    const managedProjectsCount = loggedInUser.role === 'admin'
      ? projects.length
      : (loggedInUser.managedProjectIds || []).length;

    const assignedTasks = tasks.filter(t => (t.assigneeIds || []).includes(loggedInUser.id));

    const assignedTaskCounts = assignedTasks.reduce((acc, task) => {
      acc[task.status]++;
      return acc;
    }, { pending: 0, 'in-progress': 0, completed: 0 });

    return {
      managedProjectsCount,
      assignedTasksCount: assignedTasks.length,
      ...assignedTaskCounts,
    };
  }, [loggedInUser, projects, tasks]);


  const openNewTaskForm = () => {
    setEditingTask(null);
    setIsTaskFormOpen(true);
  };

  const openEditTaskForm = (task: Task) => {
    setEditingTask(task);
    setIsTaskFormOpen(true);
  };
  
  const openViewTaskDialog = (task: Task) => {
    setTaskToView(task);
  }

  const handleAvatarSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      const reader = new FileReader();

      reader.onload = (e) => {
        const img = document.createElement('img');
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = 32;
          canvas.height = 32;
          ctx?.drawImage(img, 0, 0, 32, 32);
          const dataUrl = canvas.toDataURL(file.type);
          handleAvatarChange(dataUrl);
        };
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    }
     // Reset file input to allow re-selection of the same file
    event.target.value = '';
  };
  
  const handleAvatarChange = async (avatarDataUrl: string) => {
    if (!loggedInUser) return;
    
    try {
      await editUser(loggedInUser.id, { avatar: avatarDataUrl });
      toast({ title: 'Success', description: 'Avatar updated successfully.' });
      setIsAvatarPopoverOpen(false);
    } catch (error) {
      console.error('Error updating avatar:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'Could not update avatar.' });
    }
  }


  // RootLayout handles the main loading and auth guarding.
  // We can assume if this component renders, loggedInUser exists.
  if (dataLoading) {
      return (
        <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
            <div className="mx-auto w-full space-y-4">
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-64 w-full" />
            </div>
        </main>
      );
  }

  if (!loggedInUser) {
      // This should technically not be reached if RootLayout is working correctly,
      // but it's a good fallback.
      return null;
  }

  return (
    <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
      <div className="mx-auto w-full">
        <Card className="shadow-lg border-2 border-transparent hover:border-primary/20 transition-all duration-300">
          <CardHeader>
             {/* Top Header Row */}
             <Collapsible open={isSummaryOpen} onOpenChange={setIsSummaryOpen}>
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 flex-1">
                        <CardTitle className="text-3xl font-bold text-primary">TaskMaestro</CardTitle>
                        {summaryStats && (
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <CollapsibleTrigger asChild>
                                            <Button variant="ghost" size="icon">
                                                <Info className="h-5 w-5 text-muted-foreground" />
                                            </Button>
                                        </CollapsibleTrigger>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>Show/Hide Summary & Legend</p>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        )}
                    </div>
                
                    <div className="flex items-center gap-2">
                        {/* Mobile Menu */}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="md:hidden">
                                    <Menu />
                                    <span className="sr-only">Open navigation menu</span>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                                    <>
                                        <DropdownMenuItem asChild>
                                            <Link href="/dashboard">
                                                <BarChart2 className="mr-2 h-4 w-4" />
                                                <span>Dashboard</span>
                                            </Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem asChild>
                                            <Link href="/admin/projects">
                                                <FolderKanban className="mr-2 h-4 w-4" />
                                                <span>Project Management</span>
                                            </Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem asChild>
                                            <Link href="/admin/users">
                                                <UserCog className="mr-2 h-4 w-4" />
                                                <span>User Management</span>
                                            </Link>
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>

                        {/* Desktop Navigation */}
                        <div className="hidden md:flex items-center gap-2">
                            {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                                <>
                                    <Button variant="outline" asChild>
                                        <Link href="/dashboard">
                                            <BarChart2 className="mr-2 h-4 w-4" />
                                            <span>Dashboard</span>
                                        </Link>
                                    </Button>
                                    <Button variant="outline" asChild>
                                        <Link href="/admin/projects">
                                            <FolderKanban className="mr-2 h-4 w-4" />
                                            <span>Management</span>
                                        </Link>
                                    </Button>
                                </>
                            )}
                        </div>
                        
                        {/* User Info & Popover */}
                        <Popover open={isAvatarPopoverOpen} onOpenChange={setIsAvatarPopoverOpen}>
                            <PopoverTrigger asChild>
                                <div className="flex items-center gap-2 cursor-pointer" role="button">
                                    <div className="text-right hidden sm:block">
                                        <p className="font-semibold text-sm">{loggedInUser.name}</p>
                                        <p className="text-xs text-muted-foreground capitalize">{loggedInUser.role}</p>
                                    </div>
                                    <Avatar className="h-10 w-10 border-2 border-transparent hover:border-primary transition-colors">
                                        <AvatarImage src={loggedInUser.avatar} alt={loggedInUser.name} />
                                        <AvatarFallback>{loggedInUser.name.charAt(0)}</AvatarFallback>
                                    </Avatar>
                                </div>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="end">
                                <div className="p-4 grid gap-4">
                                <div className="space-y-2">
                                    <h4 className="font-medium leading-none">{loggedInUser.name}</h4>
                                    <p className="text-sm text-muted-foreground">
                                    {loggedInUser.email}
                                    </p>
                                </div>
                                <div className="grid gap-2">
                                    <Input
                                        id="avatar-upload"
                                        type="file"
                                        accept="image/png, image/jpeg, image/gif"
                                        className="hidden"
                                        onChange={handleAvatarSelect}
                                        />
                                    <Button asChild variant="outline">
                                        <label htmlFor="avatar-upload" className="cursor-pointer w-full justify-start">
                                            <Upload className="mr-2" />
                                            Change Avatar
                                        </label>
                                        </Button>
                                    <Button variant="outline" onClick={() => { setIsPasswordFormOpen(true); setIsAvatarPopoverOpen(false); }} className="w-full justify-start">
                                            <KeyRound className="mr-2" />
                                            Change Password
                                        </Button>
                                </div>
                                <DropdownMenuSeparator />
                                <Button variant="destructive" onClick={handleLogout} className="w-full justify-start">
                                        <LogOut className="mr-2" />
                                        Logout
                                </Button>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>
                </div>

                {/* Summary & Legend Content */}
                <CollapsibleContent>
                    <div className="hidden sm:block mt-4 pt-4 border-t">
                        {summaryStats && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1.5 font-semibold">
                                    <Briefcase />
                                    <span>Projects managed ({summaryStats.managedProjectsCount})</span>
                            </div>
                                <div className="flex items-center gap-1.5 font-semibold">
                                    <ListTodo />
                                    <span>Total Tasks ({summaryStats.assignedTasksCount}):</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <CircleDashed className="text-gray-500" />
                                    <span>pending ({summaryStats.pending})</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <Loader className="text-blue-500"/>
                                    <span>in-progress ({summaryStats['in-progress']})</span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <CheckCircle className="text-green-500" />
                                    <span>completed ({summaryStats.completed})</span>
                                </div>
                            </div>
                        )}
                        {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground mt-2">
                                <span>Legend:</span>
                                <div className="flex items-center gap-1.5"><div className="h-3 w-3 rounded-sm bg-yellow-400/80 border border-yellow-500"></div><span>Assigned to me</span></div>
                                <div className="flex items-center gap-1.5"><div className="h-3 w-3 rounded-sm bg-red-400/80 border border-red-500"></div><span>Created by me</span></div>
                                <div className="flex items-center gap-1.5"><div className="h-3 w-3 rounded-sm bg-green-400/80 border border-green-500"></div><span>In managed project</span></div>
                            </div>
                        )}
                    </div>
                </CollapsibleContent>
            </Collapsible>
             
            <Collapsible open={isMyTasksOpen} onOpenChange={setIsMyTasksOpen} className="mt-4 pt-4 border-t">
                <div className="flex items-center justify-between">
                    <CollapsibleTrigger className="flex-1">
                        <div className="flex items-center justify-between text-lg font-semibold text-primary hover:text-primary/90 transition-colors w-full">
                            <div className="flex items-center gap-2">
                                <UserCheck />
                                My Assigned Tasks ({myAssignedTasks.length})
                            </div>
                            <ChevronDown className={cn("h-6 w-6 transform transition-transform duration-200", isMyTasksOpen && "rotate-180")} />
                        </div>
                    </CollapsibleTrigger>
                    <div className="flex items-center rounded-md bg-muted p-1 gap-1 ml-4">
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant={myTasksViewMode === 'list' ? 'secondary' : 'ghost'} size="icon" onClick={() => setMyTasksViewMode('list')} className="h-8 w-8">
                                        <List />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>List View</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                        <Separator orientation="vertical" className="h-4"/>
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button variant={myTasksViewMode === 'priority-board' ? 'secondary' : 'ghost'} size="icon" onClick={() => setMyTasksViewMode('priority-board')} className="h-8 w-8">
                                        <Columns />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>Priority View</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                </div>
                <CollapsibleContent>
                    <div className="mt-4">
                       {myTasksViewMode === 'list' ? (
                            <TaskList
                                tasks={myAssignedTasks}
                                users={allUsersMap}
                                projects={projects}
                                loggedInUser={loggedInUser}
                                onTaskStatusChange={(taskId, status) => editTask(taskId, { status })}
                                onTaskDelete={deleteTask}
                                onTaskEdit={openEditTaskForm}
                                onCommentSubmit={addCommentToTask}
                                onCommentDelete={deleteComment}
                                onCommentLikeToggle={toggleCommentLike}
                                onTaskConfirm={(taskId) => editTask(taskId, { isConfirmed: true })}
                                onTaskUnconfirm={(taskId) => editTask(taskId, { isConfirmed: false })}
                                onAcceptTask={acceptTask}
                                onConfirmOverdue={confirmTaskOverdue}
                            />
                       ) : (
                            <TaskPriorityBoard
                                tasks={myAssignedTasks}
                                users={allUsersMap}
                                loggedInUser={loggedInUser}
                                onTaskClick={openViewTaskDialog}
                                onTaskStatusChange={(taskId, status) => editTask(taskId, { status })}
                            />
                       )}
                    </div>
                </CollapsibleContent>
            </Collapsible>


            {/* Project Selection & Main Controls Row */}
            {userProjects.length > 0 ? (
                <div className="mt-4 pt-4 border-t">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 flex-wrap">
                        {/* Project Selector */}
                        <div className="flex-1 flex items-center gap-3 min-w-[200px]">
                            <FolderKanban className="h-5 w-5 text-muted-foreground"/>
                            <Select value={activeProjectId ?? ""} onValueChange={setActiveProjectId}>
                                <SelectTrigger className="w-full sm:w-[280px]">
                                    <SelectValue placeholder="Select a project..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {userProjects.map(project => (
                                        <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        
                        {/* View Mode & Add Task */}
                        {activeProjectId && (
                            <div className="flex items-center justify-end gap-2">
                                <div className="flex items-center rounded-md bg-muted p-1 gap-1">
                                    <TooltipProvider>
                                      <Tooltip>
                                          <TooltipTrigger asChild>
                                              <Button variant={viewMode === 'list' ? 'secondary' : 'ghost'} size="icon" onClick={() => handleSetViewMode('list')} className="h-8 w-8">
                                                  <List />
                                              </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                              <p>List View</p>
                                          </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                    <Separator orientation="vertical" className="h-4"/>
                                    <TooltipProvider>
                                      <Tooltip>
                                          <TooltipTrigger asChild>
                                              <Button variant={viewMode === 'kanban' ? 'secondary' : 'ghost'} size="icon" onClick={() => handleSetViewMode('kanban')} className="h-8 w-8">
                                                  <LayoutGrid />
                                              </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                              <p>Kanban View</p>
                                          </TooltipContent>
                                      </Tooltip>
                                    </TooltipProvider>
                                </div>
                                <Button onClick={openNewTaskForm} className="bg-accent hover:bg-accent/90">
                                    <PlusCircle className="mr-2" />
                                    Add Task
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="mt-6"/>
            )}
          </CardHeader>
          <CardContent>
             {userProjects.length > 0 && activeProjectId ? (
              <div className="space-y-6">
                <TaskFilters 
                    onFilterChange={setFilters} 
                    counts={taskCounts}
                    showStatusTabs={viewMode === 'list'}
                />
                 {viewMode === 'list' ? (
                     <TaskList
                        tasks={filteredTasks}
                        users={allUsersMap}
                        projects={projects}
                        loggedInUser={loggedInUser}
                        onTaskStatusChange={(taskId, status) => {
                            const task = tasks.find(t => t.id === taskId);
                            if (task) editTask(taskId, { status });
                        }}
                        onTaskDelete={deleteTask}
                        onTaskEdit={openEditTaskForm}
                        onCommentSubmit={addCommentToTask}
                        onCommentDelete={deleteComment}
                        onCommentLikeToggle={toggleCommentLike}
                        onTaskConfirm={(taskId) => editTask(taskId, { isConfirmed: true })}
                        onTaskUnconfirm={(taskId) => editTask(taskId, { isConfirmed: false })}
                        onAcceptTask={acceptTask}
                        onConfirmOverdue={confirmTaskOverdue}
                        />
                 ) : (
                     <TaskKanbanBoard
                        tasks={filteredTasks}
                        users={allUsersMap}
                        loggedInUser={loggedInUser}
                        onTaskStatusChange={(taskId, status) => editTask(taskId, { status })}
                        onTaskClick={openViewTaskDialog}
                    />
                 )}
              </div>
            ) : (
                 <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                    <FolderKanban className="h-12 w-12" />
                    <h3 className="text-lg font-semibold">No projects to display</h3>
                    <p className="text-sm">You are not a member of any project, or no projects have been created yet.</p>
                     {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                         <Link href="/admin/projects" passHref>
                            <Button>
                                <FolderKanban className="mr-2" />
                                Get started by creating a new project
                            </Button>
                        </Link>
                    )}
                </div>
            )}
          </CardContent>
        </Card>
      </div>

       {isTaskFormOpen && activeProjectId && (
         <TaskForm
            isOpen={isTaskFormOpen}
            onOpenChange={setIsTaskFormOpen}
            task={editingTask}
            allUsersMap={allUsersMap}
            allProjects={projects}
            projectId={activeProjectId}
            loggedInUser={loggedInUser}
            onTaskCreate={addTask}
            onTaskUpdate={editTask}
        />
       )}
       
       <ChangePasswordForm
          isOpen={isPasswordFormOpen}
          onOpenChange={setIsPasswordFormOpen}
        />

        {taskToView && (
            <TaskDetailsDialog
                isOpen={!!taskToView}
                onOpenChange={(isOpen) => {
                    if (!isOpen) setTaskToView(null);
                }}
                task={taskToView}
                users={allUsersMap}
                projects={projects}
                loggedInUser={loggedInUser}
                onTaskStatusChange={(taskId, status) => editTask(taskId, { status })}
                onTaskDelete={deleteTask}
                onTaskEdit={(task) => {
                    setTaskToView(null);
                    openEditTaskForm(task);
                }}
                onCommentSubmit={addCommentToTask}
                onCommentDelete={deleteComment}
                onCommentLikeToggle={toggleCommentLike}
                onTaskConfirm={(taskId) => editTask(taskId, { isConfirmed: true })}
                onTaskUnconfirm={(taskId) => editTask(taskId, { isConfirmed: false })}
                onAcceptTask={acceptTask}
                onConfirmOverdue={confirmTaskOverdue}
            />
        )}
    </main>
  );
}

    