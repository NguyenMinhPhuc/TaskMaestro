
"use client";

import { useState, useEffect, useMemo } from 'react';
import type { Task, User, Group } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Home, Users } from 'lucide-react';
import { TaskStats } from '@/components/task-stats';

export default function DashboardPage() {
    const [tasks, setTasks] = useState<Task[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        try {
            const storedTasks = localStorage.getItem("tasks");
            if (storedTasks) setTasks(JSON.parse(storedTasks));

            const storedUsers = localStorage.getItem("users");
            if (storedUsers) setUsers(JSON.parse(storedUsers));
            
            const storedGroups = localStorage.getItem("groups");
            const currentGroups = storedGroups ? JSON.parse(storedGroups) : [];
            setGroups(currentGroups);

            if (currentGroups.length > 0) {
                const storedActiveGroupId = localStorage.getItem("activeGroupId");
                setSelectedGroupId(storedActiveGroupId && storedActiveGroupId !== 'null' ? storedActiveGroupId : currentGroups[0].id);
            }
        } catch (error) {
            console.error("Failed to parse from localStorage", error);
        }
        setIsMounted(true);
    }, []);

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

    const taskStats = useMemo(() => {
        if (!usersInGroup.length) return [];
        
        const stats = usersInGroup.map(user => ({
            name: user.name,
            tasks: tasksInGroup.filter(task => task.assigneeId === user.id).length,
        }));
        
        const unassignedTasks = tasksInGroup.filter(task => !task.assigneeId).length;
        if(unassignedTasks > 0) {
            stats.push({ name: 'Không giao', tasks: unassignedTasks });
        }
        
        return stats.filter(s => s.tasks > 0);

    }, [tasksInGroup, usersInGroup]);


    if (!isMounted) {
        return (
            <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8 flex items-center justify-center">
                <p>Đang tải bảng điều khiển...</p>
            </div>
        );
    }
    
    return (
        <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
            <div className="mx-auto max-w-4xl">
                 <div className="flex justify-end mb-4">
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
                       {selectedGroupId && taskStats && taskStats.length > 0 ? (
                            <TaskStats data={taskStats} />
                        ) : (
                             <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                                <Users className="h-12 w-12" />
                                <h3 className="text-lg font-semibold">Không có dữ liệu</h3>
                                <p className="text-sm">{selectedGroupId ? "Không có công việc nào được giao trong nhóm này." : "Vui lòng chọn một nhóm để xem thống kê."}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}
