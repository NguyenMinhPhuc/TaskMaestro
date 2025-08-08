
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { Task, User, Project, Status } from "@/lib/types";
import { TaskList } from "@/components/task-list";
import { TaskForm } from "@/components/task-form";
import { TaskFilters, type FilterState } from "@/components/task-filters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BarChart2, FolderKanban, LogOut, UserCog } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";
import { useData } from "@/hooks/use-data";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { signOut } = useAuth();
  const { loggedInUser, tasks, users, projects, addTask, editTask, deleteTask, listenToTasks, addCommentToTask, dataLoading } = useData();
  const router = useRouter();
  
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    status: "all",
  });

  useEffect(() => {
    // This is the page's security guard.
    // If data has finished loading and there's no user, redirect to login.
    if (!dataLoading && !loggedInUser) {
      router.replace('/login');
    }
  }, [dataLoading, loggedInUser, router]);
  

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
        // If there are no projects, ensure activeProjectId is null
        setActiveProjectId(null);
    }
  }, [userProjects, activeProjectId, loggedInUser?.id]);

  // Persist active project ID and listen to tasks for that project
  useEffect(() => {
    if (activeProjectId && loggedInUser) {
      localStorage.setItem(`activeProjectId_${loggedInUser.id}`, activeProjectId);
      const unsubscribe = listenToTasks(activeProjectId);
      return () => unsubscribe();
    }
  }, [activeProjectId, loggedInUser, listenToTasks]);

  const handleLogout = async () => {
    await signOut();
    // The redirect will be handled by this page's own useEffect guard.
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

    // If the user is a member, they only see tasks assigned to them.
    // Admins and Managers see all tasks in their accessible projects.
    if(loggedInUser.role === 'member') {
        tasksForProject = tasksForProject.filter(task => task.assigneeId === loggedInUser.id);
    }

    return tasksForProject.filter(task => {
      const keywordMatch = task.text
        .toLowerCase()
        .includes(filters.keyword.toLowerCase());
      const statusMatch = filters.status === "all" || filters.status === task.status;
      return keywordMatch && statusMatch;
    });
  }, [tasks, filters, activeProjectId, loggedInUser]);

  // Central loading state for the main app page
  if (dataLoading || !loggedInUser) {
    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
            <div className="flex flex-col items-center gap-4">
                <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <p className="text-muted-foreground">Đang tải dữ liệu...</p>
            </div>
        </div>
    );
  }

  return (
    <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
      <div className="mx-auto max-w-4xl">
        <Card className="shadow-lg border-2 border-transparent hover:border-primary/20 transition-all duration-300">
          <CardHeader>
             <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Avatar className="h-12 w-12">
                        <AvatarImage src={loggedInUser.avatar} alt={loggedInUser.name} />
                        <AvatarFallback>{loggedInUser.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div>
                        <CardTitle className="text-3xl font-bold text-primary">Chào mừng, {loggedInUser.name}!</CardTitle>
                        <CardDescription>Vai trò của bạn: <span className="font-semibold capitalize">{loggedInUser.role}</span></CardDescription>
                    </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-end">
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
                    {activeProjectId && (
                        <TaskForm 
                            allUsersMap={allUsersMap}
                            allProjects={projects}
                            projectId={activeProjectId} 
                            loggedInUser={loggedInUser}
                            onTaskCreate={addTask}
                        />
                    )}
                    <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Đăng xuất">
                        <LogOut />
                    </Button>
                </div>
            </div>
            {userProjects.length > 0 && (
                <div className="mt-6 flex items-center gap-3">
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
            )}
          </CardHeader>
          <CardContent>
             {activeProjectId ? (
              <div className="space-y-6">
                <TaskFilters onFilterChange={setFilters} />
                <TaskList
                  tasks={filteredTasks}
                  users={allUsersMap}
                  onTaskStatusChange={(taskId, status) => {
                      const task = tasks.find(t => t.id === taskId);
                      if (task) editTask(taskId, { status });
                  }}
                  onTaskDelete={deleteTask}
                  onCommentSubmit={addCommentToTask}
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
    </main>
  );
}
