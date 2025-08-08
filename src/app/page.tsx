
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
import { useAuth } from "@/hooks/use-auth";
import { collection, onSnapshot, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function Home() {
  const { appUser: loggedInUser, signOut, loading } = useAuth();
  const router = useRouter();
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [allUsers, setAllUsers] = useState<Record<string, User>>({});
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    status: "all",
  });

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && !loggedInUser) {
      router.push('/login');
    }
  }, [loggedInUser, loading, router]);


  // Fetch groups and users
  useEffect(() => {
    if (!loggedInUser) return;
    setIsLoading(true);

    const fetchInitialData = async () => {
        // Fetch all users once
        const usersQuery = query(collection(db, "users"));
        const usersSnapshot = await getDocs(usersQuery);
        const usersData = Object.fromEntries(usersSnapshot.docs.map(doc => [doc.id, { id: doc.id, ...doc.data() } as User]));
        setAllUsers(usersData);

        // Determine which groups to listen to based on user role
        let groupsQuery;
        if (loggedInUser.role === 'admin') {
            groupsQuery = query(collection(db, "groups"));
        } else if (loggedInUser.role === 'manager') {
            const visibleGroupIds = [...(loggedInUser.managedGroupIds || []), ...(loggedInUser.groupIds || [])].filter((id, index, self) => self.indexOf(id) === index);
             groupsQuery = query(collection(db, "groups"), where('id', 'in', visibleGroupIds.length > 0 ? visibleGroupIds : ['dummyId']));
        } else { // member
             groupsQuery = query(collection(db, "groups"), where('id', 'in', loggedInUser.groupIds.length > 0 ? loggedInUser.groupIds : ['dummyId']));
        }
        
        const unsubscribeGroups = onSnapshot(groupsQuery, (snapshot) => {
            const fetchedGroups = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Group));
            setGroups(fetchedGroups);
            
            // Set active group
            if (loggedInUser?.id) {
                const storedActiveGroupId = localStorage.getItem(`activeGroupId_${loggedInUser.id}`);
                if (storedActiveGroupId && fetchedGroups.some((g: Group) => g.id === storedActiveGroupId)) {
                    setActiveGroupId(storedActiveGroupId);
                } else if (fetchedGroups.length > 0) {
                    setActiveGroupId(fetchedGroups[0].id);
                } else {
                    setActiveGroupId(null);
                }
            }
            setIsLoading(false);
        }, (error) => {
            console.error("Error fetching groups:", error);
            setIsLoading(false);
        });

        return () => {
            unsubscribeGroups();
        };
    }
    
    fetchInitialData();

  }, [loggedInUser]);

  // Fetch tasks for the active group
   useEffect(() => {
    if (!activeGroupId) {
        setTasks([]);
        return;
    };

    let tasksQuery = query(collection(db, "tasks"), where("groupId", "==", activeGroupId));

    const unsubscribe = onSnapshot(tasksQuery, (snapshot) => {
        const fetchedTasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
        setTasks(fetchedTasks);
    }, (error) => {
        console.error("Error fetching tasks:", error);
    });

    return () => unsubscribe();
  }, [activeGroupId]);


  // Persist active group ID
  useEffect(() => {
    if (activeGroupId && loggedInUser) {
      localStorage.setItem(`activeGroupId_${loggedInUser.id}`, activeGroupId);
    }
  }, [activeGroupId, loggedInUser]);

  const handleLogout = async () => {
    await signOut();
    router.push('/login');
  };

  const usersInActiveGroup = useMemo(() => {
    const activeGroup = groups.find(g => g.id === activeGroupId);
    if (!activeGroup) return [];
    return activeGroup.userIds.map(id => allUsers[id]).filter(Boolean);
  }, [groups, activeGroupId, allUsers]);


  const filteredTasks = useMemo(() => {
    if (!activeGroupId || !loggedInUser) return [];
    
    let tasksForGroup = tasks;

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
  }, [tasks, filters, activeGroupId, loggedInUser]);

  
  if (loading || isLoading || !loggedInUser) {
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
                    {activeGroupId && (loggedInUser.role === 'admin' || loggedInUser.role === 'manager' || (loggedInUser.role === 'member' && groups.find(g => g.id === activeGroupId))) && (
                        <TaskForm 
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
                  users={allUsers}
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
