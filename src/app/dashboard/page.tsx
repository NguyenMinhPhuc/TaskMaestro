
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
import { UserHoursTable } from '@/components/user-hours-table';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

export interface UserStats {
    name: string;
    tasks: {
        pending: number;
        'in-progress': number;
        completed: number;
        overdue: number;
    };
}

export interface UserHourStats {
    name: string;
    completedHours: number;
    remainingHours: number;
    totalHours: number;
}


export default function DashboardPage() {
    const router = useRouter();
    const { authLoading } = useAuth();
    const { loggedInUser, tasks, users, projects, loading: dataLoading } = useData();
    
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [showEndedProjects, setShowEndedProjects] = useState(true);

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
        let baseProjects: Project[] = [];
        // Admin can see all projects
        if (loggedInUser.role === 'admin') {
            baseProjects = projects;
        }
        // Manager sees projects they manage
        else if (loggedInUser.role === 'manager') {
            baseProjects = projects.filter(p => loggedInUser.managedProjectIds?.includes(p.id));
        }

        if (showEndedProjects) {
            return baseProjects;
        }

        return baseProjects.filter(p => {
            if (!p.endDate) return true; // Always show projects without an end date
            const today = new Date();
            today.setHours(0,0,0,0);
            return new Date(p.endDate) >= today;
        });
    }, [projects, loggedInUser, showEndedProjects]);

    useEffect(() => {
        if (manageableProjects.length > 0 && !selectedProjectId) {
             const storedActiveProjectId = localStorage.getItem(`dashboard_activeProjectId_${loggedInUser?.id}`);
             if (storedActiveProjectId && (storedActiveProjectId === 'all' || manageableProjects.some(p => p.id === storedActiveProjectId))) {
                setSelectedProjectId(storedActiveProjectId);
             } else {
                setSelectedProjectId('all');
             }
        }
    }, [manageableProjects, selectedProjectId, loggedInUser?.id]);

     useEffect(() => {
        if (loggedInUser && selectedProjectId) {
            localStorage.setItem(`dashboard_activeProjectId_${loggedInUser.id}`, selectedProjectId);
        }
    }, [selectedProjectId, loggedInUser]);

    const { usersInScope, tasksInScope } = useMemo(() => {
        if (selectedProjectId === 'all') {
            const projectIdsInScope = new Set(manageableProjects.map(p => p.id));
            const userIdsInScope = new Set<string>();
            
            // Collect all users from all manageable projects, regardless of role
            users.forEach(user => {
                if ((user.projectIds || []).some(pid => projectIdsInScope.has(pid))) {
                    userIdsInScope.add(user.id);
                }
            });

            return {
                usersInScope: users.filter(u => userIdsInScope.has(u.id)),
                tasksInScope: tasks.filter(t => projectIdsInScope.has(t.projectId))
            };
        }

        const selectedProject = projects.find(p => p.id === selectedProjectId);
        if (!selectedProject) return { usersInScope: [], tasksInScope: [] };
        
        // When a specific project is selected, get all users in that project
        const userIdsInProject = new Set(selectedProject.userIds);
        
        return {
            usersInScope: users.filter(u => userIdsInProject.has(u.id)),
            tasksInScope: tasks.filter(task => task.projectId === selectedProjectId)
        };
    }, [users, projects, tasks, selectedProjectId, manageableProjects]);

    const userStats: UserStats[] = useMemo(() => {
        if (!usersInScope.length) return [];

        const statsMap: { [key: string]: UserStats } = {};

        usersInScope.forEach(user => {
            statsMap[user.id] = {
                name: user.name,
                tasks: { pending: 0, 'in-progress': 0, completed: 0, overdue: 0 },
            };
        });
        
        const unassignedStats: UserStats = {
            name: 'Không giao',
            tasks: { pending: 0, 'in-progress': 0, completed: 0, overdue: 0 },
        };
        
        tasksInScope.forEach(task => {
            const processTask = (userStat: UserStats) => {
                if (task.isOverdue) {
                    userStat.tasks.overdue++;
                } else {
                    userStat.tasks[task.status]++;
                }
            };

            if (task.assigneeIds.length === 0) {
                 processTask(unassignedStats);
            } else {
                task.assigneeIds.forEach(assigneeId => {
                    if (statsMap[assigneeId]) {
                        processTask(statsMap[assigneeId]);
                    }
                });
            }
        });

        const stats = Object.values(statsMap);
        if (unassignedStats.tasks.pending > 0 || unassignedStats.tasks['in-progress'] > 0 || unassignedStats.tasks.completed > 0 || unassignedStats.tasks.overdue > 0) {
            stats.push(unassignedStats);
        }

        return stats.filter(s => s.tasks.pending > 0 || s.tasks['in-progress'] > 0 || s.tasks.completed > 0 || s.tasks.overdue > 0);

    }, [tasksInScope, usersInScope]);

    const userHourStats: UserHourStats[] = useMemo(() => {
        if (!usersInScope.length) return [];
        
        const statsMap: { [key: string]: UserHourStats } = {};

        usersInScope.forEach(user => {
            statsMap[user.id] = {
                name: user.name,
                completedHours: 0,
                remainingHours: 0,
                totalHours: 0
            };
        });

        const unassignedStats: UserHourStats = {
            name: 'Không giao',
            completedHours: 0,
            remainingHours: 0,
            totalHours: 0
        };

        tasksInScope.forEach(task => {
            const hours = task.estimatedHours || 0;
            if (hours === 0) return;

            const processStats = (stats: UserHourStats) => {
                if (task.status === 'completed') {
                    stats.completedHours += hours;
                } else {
                    stats.remainingHours += hours;
                }
                stats.totalHours += hours;
            };

            if (task.assigneeIds.length === 0) {
                processStats(unassignedStats);
            } else {
                task.assigneeIds.forEach(assigneeId => {
                    if (statsMap[assigneeId]) {
                        processStats(statsMap[assigneeId]);
                    }
                });
            }
        });

        const stats = Object.values(statsMap);
        if(unassignedStats.totalHours > 0) {
            stats.push(unassignedStats);
        }

        return stats.filter(s => s.totalHours > 0);

    }, [tasksInScope, usersInScope]);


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
                         <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                             <div className="flex items-center gap-3">
                                <FolderKanban className="h-5 w-5 text-muted-foreground"/>
                                <Select value={selectedProjectId ?? ""} onValueChange={setSelectedProjectId}>
                                    <SelectTrigger className="w-full sm:w-[280px]">
                                        <SelectValue placeholder="Chọn một dự án..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Tất cả các dự án</SelectItem>
                                        {manageableProjects.map(project => (
                                            <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Switch
                                    id="show-ended-projects"
                                    checked={showEndedProjects}
                                    onCheckedChange={setShowEndedProjects}
                                />
                                <Label htmlFor="show-ended-projects">Hiển thị các dự án đã kết thúc</Label>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-8">
                       {selectedProjectId ? (
                            <>
                                {userStats && userStats.length > 0 ? (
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
                                {userHourStats && userHourStats.length > 0 && (
                                    <UserHoursTable data={userHourStats} />
                                )}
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
