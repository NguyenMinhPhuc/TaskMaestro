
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
import { BarChart2, FolderKanban, LogOut, UserCog, PlusCircle, Pencil, Upload, Menu } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";
import { useData } from "@/hooks/use-data";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

export default function Home() {
  const { signOut } = useAuth();
  const { loggedInUser, tasks, users, projects, addTask, editTask, deleteTask, addCommentToTask, toggleCommentLike, listenToTasks, dataLoading, editUser, acceptTask, confirmTaskOverdue } = useData();
  const { toast } = useToast();
  
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isAvatarPopoverOpen, setIsAvatarPopoverOpen] = useState(false);

  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    status: "all",
  });

  const userProjects = useMemo(() => {
    if (!loggedInUser) return [];
    if (loggedInUser.role === 'admin') return projects;
    if (loggedInUser.role === 'manager') {
        const visibleProjectIds = [...(loggedInUser.managedProjectIds || []), ...(loggedInUser.projectIds || [])].filter((id, index, self) => self.indexOf(id) === index);
        return projects.filter(p => visibleProjectIds.includes(p.id));
    }
    // member
    if (!loggedInUser.projectIds) return [];
    return projects.filter(p => loggedInUser.projectIds.includes(p.id));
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
  }, [activeProjectId, loggedInUser, listenToTasks]);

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


  const filteredTasks = useMemo(() => {
    if (!activeProjectId || !loggedInUser) return [];
    
    let tasksForProject = tasks.filter(task => task.projectId === activeProjectId);

    if(loggedInUser.role === 'member') {
        tasksForProject = tasksForProject.filter(task => (task.assigneeIds || []).includes(loggedInUser.id));
    }

    return tasksForProject.filter(task => {
      const keywordMatch = task.text
        .toLowerCase()
        .includes(filters.keyword.toLowerCase());
      const statusMatch = filters.status === "all" || filters.status === task.status;
      return keywordMatch && statusMatch;
    });
  }, [tasks, filters, activeProjectId, loggedInUser]);

  const openNewTaskForm = () => {
    setEditingTask(null);
    setIsFormOpen(true);
  };

  const openEditTaskForm = (task: Task) => {
    setEditingTask(task);
    setIsFormOpen(true);
  };
  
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
      toast({ title: 'Thành công', description: 'Avatar đã được cập nhật.' });
      setIsAvatarPopoverOpen(false);
    } catch (error) {
      console.error('Error updating avatar:', error);
      toast({ variant: 'destructive', title: 'Lỗi', description: 'Không thể cập nhật avatar.' });
    }
  }


  // RootLayout handles the main loading and auth guarding.
  // We can assume if this component renders, loggedInUser exists.
  if (dataLoading) {
      return (
        <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
            <div className="mx-auto max-w-4xl space-y-4">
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
      <div className="mx-auto max-w-4xl">
        <Card className="shadow-lg border-2 border-transparent hover:border-primary/20 transition-all duration-300">
          <CardHeader>
             {/* Top Header Section */}
             <div className="flex items-center justify-between gap-4">
                {/* Left side: Avatar, Welcome, Role */}
                <div className="flex items-center gap-2 sm:gap-4 flex-1">
                    <Popover open={isAvatarPopoverOpen} onOpenChange={setIsAvatarPopoverOpen}>
                      <PopoverTrigger asChild>
                        <div className="relative group cursor-pointer">
                          <Avatar className="h-12 w-12">
                              <AvatarImage src={loggedInUser.avatar} alt={loggedInUser.name} />
                              <AvatarFallback>{loggedInUser.name.charAt(0)}</AvatarFallback>
                          </Avatar>
                          <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                            <Pencil className="h-5 w-5 text-white" />
                          </div>
                        </div>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto">
                        <div className="grid gap-4">
                          <div className="space-y-2">
                            <h4 className="font-medium leading-none">Đổi Avatar</h4>
                            <p className="text-sm text-muted-foreground">
                              Tải lên ảnh mới từ máy tính của bạn.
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
                                <label htmlFor="avatar-upload" className="cursor-pointer">
                                  <Upload className="mr-2" />
                                  Chọn ảnh từ máy tính
                                </label>
                              </Button>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                    <div>
                        <CardTitle className="text-3xl font-bold text-primary">Chào mừng, {loggedInUser.name}!</CardTitle>
                        <CardDescription>Vai trò của bạn: <span className="font-semibold capitalize">{loggedInUser.role}</span></CardDescription>
                    </div>
                </div>

                {/* Right side: Menus & Logout */}
                <div className="flex items-center gap-2">
                    {/* Desktop Menu */}
                    <div className="hidden sm:flex items-center gap-2 flex-wrap justify-end">
                        {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                        <Link href="/admin/users" passHref>
                                <Button variant="outline">
                                    <UserCog className="mr-2" />
                                    Quản lý người dùng
                                </Button>
                            </Link>
                        )}
                        {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                        <Link href="/admin/projects" passHref>
                                <Button variant="outline">
                                    <FolderKanban className="mr-2" />
                                    Quản lý dự án
                                </Button>
                            </Link>
                        )}
                        {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                        <Link href="/dashboard" passHref>
                                <Button variant="outline">
                                    <BarChart2 className="mr-2" />
                                    Bảng điều khiển
                                </Button>
                            </Link>
                        )}
                    </div>
                    
                     {/* Mobile Menu */}
                    <div className="sm:hidden">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                    <Menu />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                                    <>
                                        <DropdownMenuItem asChild>
                                            <Link href="/dashboard">
                                                <BarChart2 className="mr-2 h-4 w-4" />
                                                <span>Bảng điều khiển</span>
                                            </Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem asChild>
                                            <Link href="/admin/projects">
                                                <FolderKanban className="mr-2 h-4 w-4" />
                                                <span>Quản lý dự án</span>
                                            </Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem asChild>
                                            <Link href="/admin/users">
                                                <UserCog className="mr-2 h-4 w-4" />
                                                <span>Quản lý người dùng</span>
                                            </Link>
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator />
                                    </>
                                )}
                                <DropdownMenuItem onClick={handleLogout} className="text-red-500 focus:text-red-500 focus:bg-red-50">
                                    <LogOut className="mr-2 h-4 w-4" />
                                    <span>Đăng xuất</span>
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>

                    <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Đăng xuất" className="hidden sm:inline-flex">
                        <LogOut />
                    </Button>
                </div>
            </div>

            {/* Bottom Header Section: Project selector and actions */}
            {userProjects.length > 0 && (
                <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <div className="flex-1 flex items-center gap-3">
                        <FolderKanban className="h-5 w-5 text-muted-foreground"/>
                        <Select value={activeProjectId ?? ""} onValueChange={setActiveProjectId}>
                            <SelectTrigger className="w-full sm:w-[280px]">
                                <SelectValue placeholder="Chọn một dự án..." />
                            </SelectTrigger>
                            <SelectContent>
                                {userProjects.map(project => (
                                    <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-center gap-2">
                         {activeProjectId && (
                            <Button onClick={openNewTaskForm} className="flex-1 sm:flex-initial">
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Thêm công việc
                            </Button>
                        )}
                        {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                            <Link href="/admin/projects" passHref>
                                <Button variant="outline" className="flex-1 sm:flex-initial">
                                    Quản lý
                                </Button>
                            </Link>
                        )}
                    </div>
                </div>
            )}
          </CardHeader>
          <CardContent>
             {userProjects.length > 0 && activeProjectId ? (
              <div className="space-y-6">
                <TaskFilters onFilterChange={setFilters} />
                <TaskList
                  tasks={filteredTasks}
                  users={allUsersMap}
                  projects={projects}
                  onTaskStatusChange={(taskId, status) => {
                      const task = tasks.find(t => t.id === taskId);
                      if (task) editTask(taskId, { status });
                  }}
                  onTaskDelete={deleteTask}
                  onTaskEdit={openEditTaskForm}
                  onCommentSubmit={addCommentToTask}
                  onCommentLikeToggle={toggleCommentLike}
                  onTaskConfirm={(taskId) => editTask(taskId, { isConfirmed: true })}
                  onTaskUnconfirm={(taskId) => editTask(taskId, { isConfirmed: false })}
                  onAcceptTask={acceptTask}
                  onConfirmOverdue={confirmTaskOverdue}
                  loggedInUser={loggedInUser}
                />
              </div>
            ) : (
                 <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                    <FolderKanban className="h-12 w-12" />
                    <h3 className="text-lg font-semibold">Không có dự án nào được hiển thị</h3>
                    <p className="text-sm">Bạn chưa phải là thành viên của dự án nào, hoặc chưa có dự án nào được tạo.</p>
                     {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                         <Link href="/admin/projects" passHref>
                            <Button>
                                <FolderKanban className="mr-2" />
                                Bắt đầu bằng cách tạo dự án mới
                            </Button>
                        </Link>
                    )}
                </div>
            )}
          </CardContent>
        </Card>
      </div>

       {isFormOpen && activeProjectId && (
         <TaskForm
            isOpen={isFormOpen}
            onOpenChange={setIsFormOpen}
            task={editingTask}
            allUsersMap={allUsersMap}
            allProjects={projects}
            projectId={activeProjectId}
            loggedInUser={loggedInUser}
            onTaskCreate={addTask}
            onTaskUpdate={editTask}
        />
       )}
    </main>
  );
}
