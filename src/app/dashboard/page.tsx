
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
    const [tasks, setTasks] = useState<Task[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [loggedInUser, setLoggedInUser] = useState<User | null>(null);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        try {
            const currentLoggedInUserId = localStorage.getItem("loggedInUserId");
            if (!currentLoggedInUserId) {
                router.push('/login');
                return;
            }
            
            const storedUsers = localStorage.getItem("users");
            const allUsers = storedUsers ? JSON.parse(storedUsers) : [];
            setUsers(allUsers);
            
            const user = allUsers.find((u: User) => u.id === currentLoggedInUserId);
            if (!user || (user.role !== 'admin' && user.role !== 'manager')) {
                 router.push('/'); // Redirect if not authorized
                 return;
            }
            setLoggedInUser(user);

            const storedTasks = localStorage.getItem("tasks");
            if (storedTasks) setTasks(JSON.parse(storedTasks));
            
            const storedGroups = localStorage.getItem("groups");
            const allGroups = storedGroups ? JSON.parse(storedGroups) : [];
            
            // Determine visible groups based on role
            let userGroups: Group[] = [];
            if (user.role === 'admin') {
                userGroups = allGroups;
            } else if (user.role === 'manager') {
                userGroups = allGroups.filter((g: Group) => user.managedGroupIds?.includes(g.id));
            }
            setGroups(userGroups);

            if (userGroups.length > 0) {
                const storedActiveGroupId = localStorage.getItem(`activeGroupId_${currentLoggedInUserId}`);
                setSelectedGroupId(storedActiveGroupId && userGroups.some(g => g.id === storedActiveGroupId) ? storedActiveGroupId : userGroups[0].id);
            }
        } catch (error) {
            console.error("Failed to parse from localStorage", error);
            router.push('/login');
        }
        setIsMounted(true);
    }, [router]);

     useEffect(() => {
        if (isMounted && loggedInUser && selectedGroupId) {
            localStorage.setItem(`activeGroupId_${loggedInUser.id}`, selectedGroupId);
        }
    }, [selectedGroupId, loggedInUser, isMounted]);

    const selectedGroup = useMemo(() => {
        return groups.find(g => g.id === selectedGroupId);
    }, [groups, selectedGroupId]);

    const usersInGroup = useMemo(() => {
        if (!selectedGroup) return [];
        return users.filter(u => selectedGroup.userIds.includes(u.id));
    }, [users, selectedGroup]);
    
    const tasksInGroup = useMemo(() => {
        if (!selectedGroupId) return [];
        return tasks.filter(t => t.groupId === selectedGroupId);
    }, [tasks, selectedGroupId]);

    const userStats: UserStats[] = useMemo(() => {
        if (!usersInGroup.length) return [];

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


    if (!isMounted || !loggedInUser) {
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
                                    {groups.map(group => (
                                        <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </CardHeader>
                    <CardContent>
                       {selectedGroupId && userStats && userStats.length > 0 ? (
                            <TaskStats data={userStats} />
                        ) : (
                             <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                                <Users className="h-12 w-12" />
                                <h3 className="text-lg font-semibold">Không có dữ liệu</h3>
                                <p className="text-sm">{selectedGroupId ? "Không có công việc nào được giao trong nhóm này." : "Bạn không quản lý nhóm nào."}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
