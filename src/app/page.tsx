"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import type { Task, User, Group } from "@/lib/types";
import { TaskList } from "@/components/task-list";
import { TaskForm } from "@/components/task-form";
import { TaskFilters, type FilterState } from "@/components/task-filters";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BarChart2, Users } from 'lucide-react';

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
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    status: "all",
  });

  useEffect(() => {
    try {
      const storedTasks = localStorage.getItem("tasks");
      if (storedTasks) setTasks(JSON.parse(storedTasks));
      
      const storedUsers = localStorage.getItem("users");
      setUsers(storedUsers ? JSON.parse(storedUsers) : initialUsers);

      const storedGroups = localStorage.getItem("groups");
      const currentGroups = storedGroups ? JSON.parse(storedGroups) : initialGroups;
      setGroups(currentGroups);
      
      const storedActiveGroupId = localStorage.getItem("activeGroupId");
      if (storedActiveGroupId && storedActiveGroupId !== 'null') {
        setActiveGroupId(storedActiveGroupId);
      } else if (currentGroups.length > 0) {
        setActiveGroupId(currentGroups[0].id);
      }

    } catch (error) {
      console.error("Failed to parse from localStorage", error);
      setUsers(initialUsers);
      setGroups(initialGroups);
    }
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (isMounted) {
      localStorage.setItem("tasks", JSON.stringify(tasks));
      localStorage.setItem("users", JSON.stringify(users));
      localStorage.setItem("groups", JSON.stringify(groups));
      if (activeGroupId) {
        localStorage.setItem("activeGroupId", activeGroupId);
      }
    }
  }, [tasks, users, groups, activeGroupId, isMounted]);

  const addTask = useCallback((task: Omit<Task, 'id' | 'completed'>) => {
    setTasks(prevTasks => [
      { ...task, id: crypto.randomUUID(), completed: false },
      ...prevTasks,
    ]);
  }, []);

  const updateTask = useCallback((updatedTask: Task) => {
    setTasks(prevTasks =>
      prevTasks.map(task => (task.id === updatedTask.id ? updatedTask : task))
    );
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks(prevTasks => prevTasks.filter(task => task.id !== id));
  }, []);

  const toggleTaskCompletion = useCallback((id: string) => {
    setTasks(prevTasks =>
      prevTasks.map(task =>
        task.id === id ? { ...task, completed: !task.completed } : task
      )
    );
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
      const statusMatch =
        filters.status === "all" ||
        (filters.status === "completed" && task.completed) ||
        (filters.status === "active" && !task.completed);
      return groupMatch && keywordMatch && statusMatch;
    });
  }, [tasks, filters, activeGroupId]);

  const usersById = useMemo(() => {
    return users.reduce((acc, user) => {
      acc[user.id] = user;
      return acc;
    }, {} as Record<string, User>);
  }, [users]);

  if (!isMounted) {
    return (
      <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8">
        <div className="mx-auto max-w-4xl">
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
                <div>
                    <CardTitle className="text-3xl font-bold text-primary">TaskMaestro</CardTitle>
                    <CardDescription>Quản lý công việc cho các nhóm của bạn.</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                    <Link href="/dashboard" passHref>
                        <Button variant="outline">
                            <BarChart2 className="mr-2" />
                            Bảng điều khiển
                        </Button>
                    </Link>
                    {activeGroupId && activeGroup && <TaskForm onAddTask={addTask} users={usersInActiveGroup} groupId={activeGroupId} />}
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
                  onToggleTask={toggleTaskCompletion}
                  onDeleteTask={deleteTask}
                />
              </div>
            ) : (
                 <div className="flex flex-col items-center justify-center gap-4 text-center text-muted-foreground py-16">
                    <Users className="h-12 w-12" />
                    <h3 className="text-lg font-semibold">Chưa chọn nhóm</h3>
                    <p className="text-sm">Vui lòng chọn một nhóm từ danh sách thả xuống để xem các công việc.</p>
                </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
