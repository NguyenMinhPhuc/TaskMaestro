
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { Task, User, Project } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Home, FolderKanban, UserCog } from 'lucide-react';
import { TaskStats } from '@/components/task-stats';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { useData } from '@/hooks/use-data';
import { UserStatsTable } from '@/components/user-stats-table';

export interface UserStats {
    name: string;
    tasks: {
        pending: number;
        'in-progress': number;
        completed: number;
    };
}

export default function DashboardPage() {
    const router = useRouter();
    const { user: loggedInUser, loading: authLoading } = useAuth();
    const { tasks, users, projects, loading: dataLoading } = useData();
    
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        setIsLoading(authLoading || dataLoading);
    }, [authLoading, dataLoading]);
    
    useEffect(() => {
        if (!isLoading && (!loggedInUser || (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager'))) {
            router.push('/');
        }
    }, [loggedInUser, isLoading, router]);

    const manageableProjects = useMemo(() => {
        if (!loggedInUser) return [];
        // Admin can see all projects
        if (loggedInUser.role === 'admin') return projects;
        // Manager sees projects they manage
        if (loggedInUser.role === 'manager') {
            return projects.filter(p => loggedInUser.managedProjectIds?.includes(p.id));
        }
        return [];
    }, [projects, loggedInUser]);

    useEffect(() => {
        if (manageableProjects.length > 0 && !selectedProjectId) {
             const storedActiveProjectId = localStorage.getItem(`dashboard_activeProjectId_${loggedInUser?.id}`);
             if (storedActiveProjectId && manageableProjects.some(p => p.id === storedActiveProjectId)) {
                setSelectedProjectId(storedActiveProjectId);
             } else {
                setSelectedProjectId(manageableProjects[0].id);
             }
        }
    }, [manageableProjects, selectedProjectId, loggedInUser?.id]);

     useEffect(() => {
        if (loggedInUser && selectedProjectId) {
            localStorage.setItem(`dashboard_activeProjectId_${loggedInUser.id}`, selectedProjectId);
        }
    }, [selectedProjectId, loggedInUser]);

    const usersInProject = useMemo(() => {
        const selectedProject = projects.find(p => p.id === selectedProjectId);
        if (!selectedProject) return [];
        return users.filter(u => selectedProject.userIds.includes(u.id));
    }, [users, projects, selectedProjectId]);
    
    const tasksInProject = useMemo(() => {
        return tasks.filter(task => task.projectId === selectedProjectId);
    }, [tasks, selectedProjectId]);

    const userStats: UserStats[] = useMemo(() => {
        if (!usersInProject.length || !tasksInProject.length) return [];

        const stats: UserStats[] = usersInProject.map(user => {
            const userTasks = tasksInProject.filter(task => task.assigneeId === user.id);
            return {
                name: user.name,
                tasks: {
                    pending: userTasks.filter(t => t.status === 'pending').length,
                    'in-progress': userTasks.filter(t => t.status === 'in-progress').length,
                    completed: userTasks.filter(t => t.status === 'completed').length,
                }
            };
        });

        const unassignedTasks = tasksInProject.filter(task => !task.assigneeId);
        if (unassignedTasks.length > 0) {
            stats.push({
                name: 'Không giao',
                tasks: {
                    pending: unassignedTasks.filter(t => t.status === 'pending').length,
                    'in-progress': unassignedTasks.filter(t => t.status === 'in-progress').length,
                    completed: unassignedTasks.filter(t => t.status === 'completed').length,
                }
            });
        }
        
        return stats.filter(s => s.tasks.pending > 0 || s.tasks['in-progress'] > 0 || s.tasks.completed > 0);

    }, [tasksInProject, usersInProject]);

    if (isLoading || !loggedInUser) {
        return (
            <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8 flex items-center justify-center">
                 <div className="mx-auto max-w-4xl w-full">
                    <Skeleton className="h-[500px] w-full" />
                </div>
            </div>
        );
    }
    
    return (
        <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
            <div className="mx-auto max-w-4xl">
                 <div className="flex justify-end gap-2 mb-4">
                    <Link href="/admin/projects" passHref>
                        <Button variant="outline">
                            <FolderKanban className="mr-2" />
                            Quản lý dự án
                        </Button>
                    </Link>
                    <Link href="/admin/users" passHref>
                        <Button variant="outline">
                            <UserCog className="mr-2" />
                            Quản lý người dùng
                        </Button>
                    </Link>
                    <Link href="/" passHref>
                        <Button variant="outline">
                            <Home className="mr-2" />
                            Trang chủ
                        </Button>
                    </Link>
                </div>
                <Card className="shadow-lg">
                    <CardHeader>
                        <CardTitle className="text-3xl font-bold text-primary">Bảng điều khiển thống kê</CardTitle>
                        <CardDescription>Phân tích phân công công việc trong các dự án của bạn.</CardDescription>
                         <div className="mt-6 flex items-center gap-3">
                            <FolderKanban className="h-5 w-5 text-muted-foreground"/>
                            <Select value={selectedProjectId ?? ""} onValueChange={setSelectedProjectId}>
                                <SelectTrigger className="w-full sm:w-[280px]">
                                    <SelectValue placeholder="Chọn một dự án..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {manageableProjects.map(project => (
                                        <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-8">
                       {selectedProjectId && userStats && userStats.length > 0 ? (
                            <>
                                <TaskStats data={userStats} />
                                <UserStatsTable data={userStats} />
                            </>
                        ) : (
                             <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                                <FolderKanban className="h-12 w-12" />
                                <h3 className="text-lg font-semibold">{manageableProjects.length > 0 ? "Không có dữ liệu công việc" : "Không có dự án để hiển thị"}</h3>
                                <p className="text-sm">{manageableProjects.length > 0 ? "Không có công việc nào được giao trong dự án này." : (loggedInUser.role === 'manager' ? "Bạn không quản lý dự án nào." : "Bạn cần được thêm vào một dự án.")}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
