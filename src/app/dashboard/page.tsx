
"use client";

import { useState, useEffect, useMemo, useCallback } from 'react';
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
import { collection, onSnapshot, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';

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
    const { appUser: loggedInUser, loading } = useAuth();
    
    const [tasks, setTasks] = useState<Task[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [isLoadingData, setIsLoadingData] = useState(true);

     useEffect(() => {
        if (!loading && (!loggedInUser || (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager'))) {
            router.push('/');
        }
    }, [loggedInUser, loading, router]);


    const fetchData = useCallback(async () => {
        if (!loggedInUser) return;
        setIsLoadingData(true);

        // Determine which groups to listen to based on role
        let groupsQuery;
        if (loggedInUser.role === 'admin') {
            groupsQuery = query(collection(db, "groups"));
        } else if (loggedInUser.role === 'manager') {
            const groupIds = loggedInUser.managedGroupIds || [];
            if (groupIds.length === 0) {
                setGroups([]);
                setUsers([]);
                setIsLoadingData(false);
                return;
            }
            groupsQuery = query(collection(db, "groups"), where('id', 'in', groupIds));
        } else {
             setGroups([]);
             setUsers([]);
             setIsLoadingData(false);
             return;
        }

        const groupsSnapshot = await getDocs(groupsQuery);
        const fetchedGroups = groupsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Group));
        setGroups(fetchedGroups);
        
        if (fetchedGroups.length > 0) {
            const allUserIds = new Set<string>();
            fetchedGroups.forEach(g => g.userIds.forEach(uid => allUserIds.add(uid)));
            
            if (allUserIds.size > 0) {
                const usersQuery = query(collection(db, "users"), where('__name__', 'in', Array.from(allUserIds)));
                const usersSnapshot = await getDocs(usersQuery);
                setUsers(usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));
            } else {
                setUsers([]);
            }
            
            const currentSelectedGroupId = selectedGroupId;
            if (!currentSelectedGroupId || !fetchedGroups.some(g => g.id === currentSelectedGroupId)) {
                const storedActiveGroupId = localStorage.getItem(`dashboard_activeGroupId_${loggedInUser.id}`);
                if (storedActiveGroupId && fetchedGroups.some(g => g.id === storedActiveGroupId)) {
                    setSelectedGroupId(storedActiveGroupId);
                } else {
                    setSelectedGroupId(fetchedGroups[0].id);
                }
            }
        } else {
            setUsers([]);
            setSelectedGroupId(null);
        }
        
        setIsLoadingData(false);
    }, [loggedInUser, selectedGroupId]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);


    useEffect(() => {
        if (!selectedGroupId) {
            setTasks([]);
            return;
        }
        const tasksQuery = query(collection(db, "tasks"), where("groupId", "==", selectedGroupId));
        const unsubscribeTasks = onSnapshot(tasksQuery, (snapshot) => {
            setTasks(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task)));
        }, (error) => {
            console.error("Error fetching tasks for dashboard:", error);
        });
        return () => unsubscribeTasks();
    }, [selectedGroupId]);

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
    
    const userStats: UserStats[] = useMemo(() => {
        if (!usersInGroup.length) return [];

        const stats: UserStats[] = usersInGroup.map(user => {
            const userTasks = tasks.filter(task => task.assigneeId === user.id);
            return {
                name: user.name,
                tasks: {
                    pending: userTasks.filter(t => t.status === 'pending').length,
                    'in-progress': userTasks.filter(t => t.status === 'in-progress').length,
                    completed: userTasks.filter(t => t.status === 'completed').length,
                }
            };
        });

        const unassignedTasks = tasks.filter(task => !task.assigneeId);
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

    }, [tasks, usersInGroup]);

    if (loading || isLoadingData || !loggedInUser) {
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
                                <h3 className="text-lg font-semibold">{groups.length > 0 ? "Không có dữ liệu công việc" : "Không có nhóm để hiển thị"}</h3>
                                <p className="text-sm">{groups.length > 0 ? "Không có công việc nào được giao trong nhóm này." : "Bạn không quản lý nhóm nào hoặc cần được thêm vào một nhóm."}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
