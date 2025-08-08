
"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { Task, User, Group, Status, Role } from "@/lib/types";
import { TaskList } from "@/components/task-list";
import { TaskForm } from "@/components/task-form";
import { TaskFilters, type FilterState } from "@/components/task-filters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BarChart2, Users, LogOut, UserCog } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

const initialUsers: User[] = [
    // Super Admin
    { id: "user-1", username: "admin", name: "Quản trị viên", avatar: "https://placehold.co/32x32.png", password: "password", role: "admin", groupIds: ['group-1', 'group-2', 'group-3'] },
    // Group Managers
    { id: "user-2", username: "manager1", name: "Quản lý Marketing", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedGroupIds: ['group-1'], groupIds: ['group-1'] },
    { id: "user-3", username: "manager2", name: "Quản lý Kỹ thuật", avatar: "https://placehold.co/32x32.png", password: "password", role: "manager", managedGroupIds: ['group-2'], groupIds: ['group-2'] },
    // Members
    { id: "user-4", username: "member1", name: "Thành viên 1", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-1'] },
    { id: "user-5", username: "member2", name: "Thành viên 2", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-2', 'group-3'] },
    { id: "user-6", username: "member3", name: "Thành viên 3", avatar: "https://placehold.co/32x32.png", password: "password", role: "member", groupIds: ['group-2'] },
];

const initialGroups: Group[] = [
  { id: 'group-1', name: 'Nhóm Marketing', userIds: ['user-1', 'user-2', 'user-4'] },
  { id: 'group-2', name: 'Nhóm Kỹ thuật', userIds: ['user-1', 'user-3', 'user-5', 'user-6'] },
  { id: 'group-3', name: 'Nhóm Thiết kế', userIds: ['user-1', 'user-5'] },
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

  // Initial data setup and user auth check
  useEffect(() => {
    // This effect runs only on the client
    

    if (typeof window !== 'undefined') {
        if (!localStorage.getItem("users")) {
            localStorage.setItem("users", JSON.stringify(initialUsers));
        }
        if (!localStorage.getItem("groups")) {
            localStorage.setItem("groups", JSON.stringify(initialGroups));
        }
        
        try {
        const loggedInUserId = localStorage.getItem("loggedInUserId");
        if (!loggedInUserId) {
            router.push('/login');
            return;
        }

        const storedUsers = localStorage.getItem("users");
        const currentUsers = storedUsers ? JSON.parse(storedUsers) : [];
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
        const allGroups = storedGroups ? JSON.parse(storedGroups) : [];

        // Determine visible groups based on role
        let userGroups: Group[] = [];
        if(user.role === 'admin') {
            userGroups = allGroups;
        } else if (user.role === 'manager') {
            userGroups = allGroups.filter((g: Group) => user.managedGroupIds?.includes(g.id) || user.groupIds?.includes(g.id));
        } else { // member
            userGroups = allGroups.filter((g: Group) => user.groupIds?.includes(g.id));
        }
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
        } finally {
            setIsMounted(true);
        }
    }
  }, [router]);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("tasks", JSON.stringify(tasks));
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
      if (!isMounted) return undefined;
    return groups.find(g => g.id === activeGroupId);
  }, [groups, activeGroupId, isMounted]);

  const usersInActiveGroup = useMemo(() => {
    if (!activeGroup || !isMounted) return [];
    
    const allSystemUsers = JSON.parse(localStorage.getItem("users") || "[]");
    return allSystemUsers.filter((u: User) => activeGroup.userIds.includes(u.id));

  }, [activeGroup, isMounted]);

  const usersById = useMemo(() => {
    if (!isMounted) return {};
    const allSystemUsers = JSON.parse(localStorage.getItem("users") || "[]");
    return allSystemUsers.reduce((acc: Record<string, User>, user: User) => {
      acc[user.id] = user;
      return acc;
    }, {} as Record<string, User>);
  }, [isMounted]);

  const filteredTasks = useMemo(() => {
    if (!activeGroupId || !loggedInUser || !isMounted) return [];
    
    let tasksForGroup = tasks.filter(task => task.groupId === activeGroupId);

    // Filter tasks based on role
    if(loggedInUser.role === 'member') {
        tasksForGroup = tasksForGroup.filter(task => task.assigneeId === loggedInUser.id || !task.assigneeId);
    }
    // Admins and Managers see all tasks in the group

    return tasksForGroup.filter(task => {
      const keywordMatch = task.text
        .toLowerCase()
        .includes(filters.keyword.toLowerCase());
      const statusMatch = filters.status === "all" || filters.status === task.status;
      return keywordMatch && statusMatch;
    });
  }, [tasks, filters, activeGroupId, loggedInUser, isMounted]);

  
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
                        <CardDescription>Vai trò của bạn: <span className="font-semibold capitalize">{loggedInUser.role}</span></CardDescription>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {(loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                       <Link href="/admin/users" passHref>
                            <Button variant="outline">
                                <UserCog className="mr-2" />
                                Quản lý người dùng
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
                    {activeGroupId && activeGroup && (loggedInUser.role === 'admin' || loggedInUser.role === 'manager') && (
                        <TaskForm 
                            onAddTask={addTask} 
                            users={usersInActiveGroup} 
                            groupId={activeGroupId} 
                            creatorId={loggedInUser.id}
                        />
                    )}
                    <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Đăng xuất">
                        <LogOut />
                    </Button>
                </div>
            </div>
            {groups.length > 0 && (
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
            )}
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
                  canDelete={loggedInUser.role !== 'member'}
                />
              </div>
            ) : (
                 <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                    <Users className="h-12 w-12" />
                    <h3 className="text-lg font-semibold">Không có nhóm nào được hiển thị</h3>
                    <p className="text-sm">Bạn có thể không phải là thành viên của nhóm nào, hoặc cần chọn một nhóm để xem.</p>
                </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
