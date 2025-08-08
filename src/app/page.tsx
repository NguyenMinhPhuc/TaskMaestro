
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { Task, User, Group, Status } from "@/lib/types";
import { TaskList } from "@/components/task-list";
import { TaskForm } from "@/components/task-form";
import { TaskFilters, type FilterState } from "@/components/task-filters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BarChart2, Users, LogOut } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

const initialUsers: User[] = [
  { id: "user-1", name: "Thành viên 1", avatar: "https://placehold.co/32x32.png" },
  { id: "user-2", name: "Thành viên 2", avatar: "https://placehold.co/32x32.png" },
  { id: "user-3", name: "Thành viên 3", avatar: "https://placehold.co/32x32.png" },
  { id: "user-4", name: "Thành viên 4", avatar: "https://placehold.co/32x32.png" },
  { id: "user-5", name: "Thành viên 5", avatar: "https://placehold.co/32x32.png" },
];

const initialGroups: Group[] = [
  { id: 'group-1', name: 'Nhóm Marketing', userIds: ['user-1', 'user-2'] },
  { id: 'group-2', name: 'Nhóm Kỹ thuật', userIds: ['user-1', 'user-3', 'user-4'] },
  { id: 'group-3', name: 'Nhóm Thiết kế', userIds: ['user-2', 'user-5'] },
];

export default function Home() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loggedInUser, setLoggedInUser] = useState<User | null>(null);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    status: "all",
  });

  useEffect(() => {
    try {
      const loggedInUserId = localStorage.getItem("loggedInUserId");
      if (!loggedInUserId) {
        router.push('/login');
        return;
      }

      const storedUsers = localStorage.getItem("users");
      const currentUsers = storedUsers ? JSON.parse(storedUsers) : initialUsers;
      setUsers(currentUsers);

      const user = currentUsers.find((u: User) => u.id === loggedInUserId);
      setLoggedInUser(user || null);
      if (!user) {
         router.push('/login');
         return;
      }

      const storedTasks = localStorage.getItem("tasks");
      if (storedTasks) setTasks(JSON.parse(storedTasks));

      const storedGroups = localStorage.getItem("groups");
      const allGroups = storedGroups ? JSON.parse(storedGroups) : initialGroups;

      const userGroups = allGroups.filter((g: Group) => g.userIds.includes(loggedInUserId));
      setGroups(userGroups);
      
      const storedActiveGroupId = localStorage.getItem(`activeGroupId_${loggedInUserId}`);
      if (storedActiveGroupId && userGroups.some((g: Group) => g.id === storedActiveGroupId)) {
        setActiveGroupId(storedActiveGroupId);
      } else if (userGroups.length > 0) {
        setActiveGroupId(userGroups[0].id);
      }

    } catch (error) {
      console.error("Failed to access localStorage", error);
      router.push('/login');
    }
    setIsMounted(true);
  }, [router]);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("tasks", JSON.stringify(tasks));
      // Users and Groups are set on login page now
      if (activeGroupId && loggedInUser) {
        localStorage.setItem(`activeGroupId_${loggedInUser.id}`, activeGroupId);
      }
    }
  }, [tasks, activeGroupId, loggedInUser, isMounted]);

  const handleLogout = () => {
    localStorage.removeItem('loggedInUserId');
    router.push('/login');
  };

  const addTask = useCallback((task: Omit<Task, 'id' | 'status'>) => {
    setTasks(prevTasks => [
      { ...task, id: crypto.randomUUID(), status: 'pending' },
      ...prevTasks,
    ]);
  }, []);

  const updateTaskStatus = useCallback((taskId: string, status: Status) => {
    setTasks(prevTasks =>
      prevTasks.map(task =>
        task.id === taskId ? { ...task, status: status } : task
      )
    );
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks(prevTasks => prevTasks.filter(task => task.id !== id));
  }, []);

  const activeGroup = useMemo(() => {
    return groups.find(g => g.id === activeGroupId);
  }, [groups, activeGroupId]);

  const usersInActiveGroup = useMemo(() => {
    if (!activeGroup) return [];
    return users.filter(u => activeGroup.userIds.includes(u.id));
  }, [users, activeGroup]);

  const filteredTasks = useMemo(() => {
    if (!activeGroupId) return [];
    return tasks.filter(task => {
      const groupMatch = task.groupId === activeGroupId;
      const keywordMatch = task.text
        .toLowerCase()
        .includes(filters.keyword.toLowerCase());
      const statusMatch = filters.status === "all" || filters.status === task.status;
      return groupMatch && keywordMatch && statusMatch;
    });
  }, [tasks, filters, activeGroupId]);

  const usersById = useMemo(() => {
    return users.reduce((acc, user) => {
      acc[user.id] = user;
      return acc;
    }, {} as Record<string, User>);
  }, [users]);
  
  if (!isMounted || !loggedInUser) {
    return (
      <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8 flex items-center justify-center">
        <div className="mx-auto max-w-4xl w-full">
          <Skeleton className="h-48 w-full" />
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
                        <CardDescription>Quản lý công việc cho các nhóm của bạn.</CardDescription>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Link href="/dashboard" passHref>
                        <Button variant="outline">
                            <BarChart2 className="mr-2" />
                            Bảng điều khiển
                        </Button>
                    </Link>
                    {activeGroupId && activeGroup && <TaskForm onAddTask={addTask} users={usersInActiveGroup} groupId={activeGroupId} />}
                    <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Đăng xuất">
                        <LogOut />
                    </Button>
                </div>
            </div>
            <div className="mt-6 flex items-center gap-3">
                <Users className="h-5 w-5 text-muted-foreground"/>
                <Select value={activeGroupId ?? ""} onValueChange={setActiveGroupId}>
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
             {activeGroupId ? (
              <div className="space-y-6">
                <TaskFilters onFilterChange={setFilters} />
                <TaskList
                  tasks={filteredTasks}
                  users={usersById}
                  onUpdateTaskStatus={updateTaskStatus}
                  onDeleteTask={deleteTask}
                />
              </div>
            ) : (
                 <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                    <Users className="h-12 w-12" />
                    <h3 className="text-lg font-semibold">Không có nhóm nào</h3>
                    <p className="text-sm">Bạn không phải là thành viên của bất kỳ nhóm nào.</p>
                </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
