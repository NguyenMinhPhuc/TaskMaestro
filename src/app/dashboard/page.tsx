
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { Task, User, Group } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Home, Users, UserCog } from 'lucide-react';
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
    const { tasks, users, groups, loading: dataLoading } = useData();
    
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        setIsLoading(authLoading || dataLoading);
    }, [authLoading, dataLoading]);
    
    useEffect(() => {
        if (!isLoading && (!loggedInUser || (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager'))) {
            router.push('/');
        }
    }, [loggedInUser, isLoading, router]);

    const manageableGroups = useMemo(() => {
        if (!loggedInUser) return [];
        // Admin can see all groups
        if (loggedInUser.role === 'admin') return groups;
        // Manager sees groups they manage
        if (loggedInUser.role === 'manager') {
            return groups.filter(g => loggedInUser.managedGroupIds?.includes(g.id));
        }
        return [];
    }, [groups, loggedInUser]);

    useEffect(() => {
        if (manageableGroups.length > 0 && !selectedGroupId) {
             const storedActiveGroupId = localStorage.getItem(`dashboard_activeGroupId_${loggedInUser?.id}`);
             if (storedActiveGroupId && manageableGroups.some(g => g.id === storedActiveGroupId)) {
                setSelectedGroupId(storedActiveGroupId);
             } else {
                setSelectedGroupId(manageableGroups[0].id);
             }
        }
    }, [manageableGroups, selectedGroupId, loggedInUser?.id]);

     useEffect(() => {
        if (loggedInUser && selectedGroupId) {
            localStorage.setItem(`dashboard_activeGroupId_${loggedInUser.id}`, selectedGroupId);
        }
    }, [selectedGroupId, loggedInUser]);

    const usersInGroup = useMemo(() => {
        const selectedGroup = groups.find(g => g.id === selectedGroupId);
        if (!selectedGroup) return [];
        return users.filter(u => selectedGroup.userIds.includes(u.id));
    }, [users, groups, selectedGroupId]);
    
    const tasksInGroup = useMemo(() => {
        return tasks.filter(task => task.groupId === selectedGroupId);
    }, [tasks, selectedGroupId]);

    const userStats: UserStats[] = useMemo(() => {
        if (!usersInGroup.length || !tasksInGroup.length) return [];

        const stats: UserStats[] = usersInGroup.map(user => {
            const userTasks = tasksInGroup.filter(task => task.assigneeId === user.id);
            return {
                name: user.name,
                tasks: {
                    pending: userTasks.filter(t => t.status === 'pending').length,
                    'in-progress': userTasks.filter(t => t.status === 'in-progress').length,
                    completed: userTasks.filter(t => t.status === 'completed').length,
                }
            };
        });

        const unassignedTasks = tasksInGroup.filter(task => !task.assigneeId);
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

    }, [tasksInGroup, usersInGroup]);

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
                        <CardDescription>Phân tích phân công công việc trong các nhóm của bạn.</CardDescription>
                         <div className="mt-6 flex items-center gap-3">
                            <Users className="h-5 w-5 text-muted-foreground"/>
                            <Select value={selectedGroupId ?? ""} onValueChange={setSelectedGroupId}>
                                <SelectTrigger className="w-full sm:w-[280px]">
                                    <SelectValue placeholder="Chọn một nhóm..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {manageableGroups.map(group => (
                                        <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-8">
                       {selectedGroupId && userStats && userStats.length > 0 ? (
                            <>
                                <TaskStats data={userStats} />
                                <UserStatsTable data={userStats} />
                            </>
                        ) : (
                             <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                                <Users className="h-12 w-12" />
                                <h3 className="text-lg font-semibold">{manageableGroups.length > 0 ? "Không có dữ liệu công việc" : "Không có nhóm để hiển thị"}</h3>
                                <p className="text-sm">{manageableGroups.length > 0 ? "Không có công việc nào được giao trong nhóm này." : (loggedInUser.role === 'manager' ? "Bạn không quản lý nhóm nào." : "Bạn cần được thêm vào một nhóm.")}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}

    

