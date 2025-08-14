
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { Task, User, Project } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Home, FolderKanban, UserCog, FileDown, Calendar as CalendarIcon } from 'lucide-react';
import { TaskStats } from '@/components/task-stats';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/use-auth';
import { useData } from '@/hooks/use-data';
import { UserStatsTable } from '@/components/user-stats-table';
import { UserHoursTable } from '@/components/user-hours-table';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import * as XLSX from 'xlsx';


export interface UserStats {
    userId: string;
    name: string;
    tasks: {
        pending: number;
        'in-progress': number;
        completed: number;
        overdue: number;
    };
}

export interface UserHourStats {
    userId: string;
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
    const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});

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
        let tasksFilteredByDate = tasks;
        if(dateRange.from || dateRange.to){
            tasksFilteredByDate = tasks.filter(task => {
                const taskDate = new Date(task.createdAt);
                const from = dateRange.from ? new Date(dateRange.from) : null;
                const to = dateRange.to ? new Date(dateRange.to) : null;
                if(from) from.setHours(0,0,0,0);
                if(to) to.setHours(23,59,59,999);
                if(from && to) return taskDate >= from && taskDate <= to;
                if(from) return taskDate >= from;
                if(to) return taskDate <= to;
                return true;
            });
        }


        if (selectedProjectId === 'all') {
            const projectIdsInScope = new Set(manageableProjects.map(p => p.id));
            const userIdsInScope = new Set<string>();
            
            users.forEach(user => {
                if ((user.projectIds || []).some(pid => projectIdsInScope.has(pid))) {
                    userIdsInScope.add(user.id);
                }
            });

            return {
                usersInScope: users.filter(u => userIdsInScope.has(u.id)),
                tasksInScope: tasksFilteredByDate.filter(t => projectIdsInScope.has(t.projectId))
            };
        }

        const selectedProject = projects.find(p => p.id === selectedProjectId);
        if (!selectedProject) return { usersInScope: [], tasksInScope: [] };
        
        const userIdsInProject = new Set(selectedProject.userIds);
        
        return {
            usersInScope: users.filter(u => userIdsInProject.has(u.id)),
            tasksInScope: tasksFilteredByDate.filter(task => task.projectId === selectedProjectId)
        };
    }, [users, projects, tasks, selectedProjectId, manageableProjects, dateRange]);

    const userStats: UserStats[] = useMemo(() => {
        if (!usersInScope.length) return [];

        const statsMap: { [key: string]: UserStats } = {};

        usersInScope.forEach(user => {
            statsMap[user.id] = {
                userId: user.id,
                name: user.name,
                tasks: { pending: 0, 'in-progress': 0, completed: 0, overdue: 0 },
            };
        });
        
        const unassignedStats: UserStats = {
            userId: 'unassigned',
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
                userId: user.id,
                name: user.name,
                completedHours: 0,
                remainingHours: 0,
                totalHours: 0
            };
        });

        const unassignedStats: UserHourStats = {
            userId: 'unassigned',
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
    
    const projectsMap = useMemo(() => {
        return projects.reduce((acc, p) => {
            acc[p.id] = p.name;
            return acc;
        }, {} as Record<string, string>)
    }, [projects]);

    const handleExportToExcel = () => {
        const dataToExport = usersInScope.map(user => {
            const uStats = userStats.find(s => s.userId === user.id);
            const uHourStats = userHourStats.find(h => h.userId === user.id);
            
            const projectNames = (user.projectIds || []).map(pid => projectsMap[pid]).filter(Boolean).join(', ');

            return {
                'Thành viên': user.name,
                'Vai trò': user.role,
                'Danh sách dự án': projectNames,
                'Công việc Chờ': uStats?.tasks.pending ?? 0,
                'Công việc Đang làm': uStats?.tasks['in-progress'] ?? 0,
                'Công việc Hoàn thành': uStats?.tasks.completed ?? 0,
                'Công việc Trễ hạn': uStats?.tasks.overdue ?? 0,
                'Giờ đã hoàn thành': uHourStats?.completedHours ?? 0,
                'Giờ còn lại': uHourStats?.remainingHours ?? 0,
                'Tổng giờ ước tính': uHourStats?.totalHours ?? 0,
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(dataToExport);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Báo cáo thống kê");

        const selectedProjectName = selectedProjectId === 'all' ? 'Tat-ca-du-an' : projects.find(p => p.id === selectedProjectId)?.name.replace(/\s+/g, '-') || 'Bao-cao';
        const dateString = format(new Date(), 'yyyy-MM-dd');
        XLSX.writeFile(workbook, `Bao-cao_${selectedProjectName}_${dateString}.xlsx`);
    };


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
                         <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 flex-wrap">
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
                            <div className="flex items-center gap-3">
                                 <Popover>
                                    <PopoverTrigger asChild>
                                        <Button
                                            id="date"
                                            variant={"outline"}
                                            className="w-[260px] justify-start text-left font-normal"
                                        >
                                            <CalendarIcon className="mr-2 h-4 w-4" />
                                            {dateRange?.from ? (
                                                dateRange.to ? (
                                                    <>
                                                        {format(dateRange.from, "dd/MM/y", { locale: vi })} - {format(dateRange.to, "dd/MM/y", { locale: vi })}
                                                    </>
                                                ) : (
                                                    format(dateRange.from, "dd/MM/y", { locale: vi })
                                                )
                                            ) : (
                                                <span>Chọn khoảng thời gian</span>
                                            )}
                                        </Button>
                                    </PopoverTrigger>
                                    <PopoverContent className="w-auto p-0" align="start">
                                        <Calendar
                                            initialFocus
                                            mode="range"
                                            defaultMonth={dateRange?.from}
                                            selected={dateRange}
                                            onSelect={setDateRange}
                                            numberOfMonths={2}
                                            locale={vi}
                                        />
                                    </PopoverContent>
                                </Popover>
                            </div>
                            <div className="flex items-center space-x-2">
                                <Switch
                                    id="show-ended-projects"
                                    checked={showEndedProjects}
                                    onCheckedChange={setShowEndedProjects}
                                />
                                <Label htmlFor="show-ended-projects">Hiển thị dự án đã kết thúc</Label>
                            </div>
                             <div className="ml-auto">
                                <Button onClick={handleExportToExcel} disabled={userStats.length === 0}>
                                    <FileDown className="mr-2"/>
                                    Xuất Excel
                                </Button>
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
                                        <p className="text-sm">{manageableProjects.length > 0 ? "Không có công việc nào được giao trong bộ lọc hiện tại." : (loggedInUser.role === 'manager' ? "Bạn không quản lý dự án nào." : "Bạn cần được thêm vào một dự án.")}</p>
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
                                <p className="text-sm">{manageableProjects.length > 0 ? "Không có công việc nào được giao trong bộ lọc hiện tại." : (loggedInUser.role === 'manager' ? "Bạn không quản lý dự án nào." : "Bạn cần được thêm vào một dự án.")}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}

    
