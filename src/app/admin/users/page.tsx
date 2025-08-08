
"use client";

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { User, Group } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, PlusCircle, Trash2, Edit, Home, Database } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { UserForm } from '@/components/user-form';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { collection, onSnapshot, query, where, doc, writeBatch, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function UserManagementPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { appUser: loggedInUser, loading } = useAuth();

    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [isLoadingData, setIsLoadingData] = useState(true);
    
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [deletingUser, setDeletingUser] = useState<User | null>(null);
    const [filterGroupId, setFilterGroupId] = useState<string>('all');

    // Auth check
    useEffect(() => {
        if (!loading && (!loggedInUser || (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager'))) {
            router.push('/');
        }
    }, [loggedInUser, loading, router]);

    const fetchData = useCallback(async () => {
        setIsLoadingData(true);
        // Using getDocs for a one-time fetch, then using onUserUpdate for refresh
        const usersSnapshot = await getDocs(collection(db, "users"));
        setUsers(usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as User)));

        const groupsSnapshot = await getDocs(collection(db, "groups"));
        setGroups(groupsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Group)));
        
        setIsLoadingData(false);
    }, []);

    // Initial data fetching
    useEffect(() => {
        fetchData();
    }, [fetchData]);


    const handleDeleteUser = async () => {
        if (!deletingUser) return;
        if (deletingUser.id === loggedInUser?.id) {
            toast({ variant: "destructive", title: "Lỗi", description: "Bạn không thể xóa chính mình." });
            setDeletingUser(null);
            return;
        }

        try {
            const batch = writeBatch(db);

            // 1. Remove user from all groups they are a member of
            const userGroups = groups.filter(g => g.userIds.includes(deletingUser.id));
            userGroups.forEach(group => {
                const groupRef = doc(db, "groups", group.id);
                const updatedUserIds = group.userIds.filter(id => id !== deletingUser.id);
                batch.update(groupRef, { userIds: updatedUserIds });
            });
            
            // 2. Unassign all tasks from the user (set assigneeId to null)
            const tasksQuery = query(collection(db, "tasks"), where("assigneeId", "==", deletingUser.id));
            const tasksSnapshot = await getDocs(tasksQuery);
            tasksSnapshot.forEach(taskDoc => {
                batch.update(taskDoc.ref, { assigneeId: null });
            });


            // 3. Delete the user document from Firestore
            const userRef = doc(db, "users", deletingUser.id);
            batch.delete(userRef);
            
            // 4. Deleting the user from Firebase Auth requires a server action with admin privileges.
            // This is disabled in the client-only refactor for security.
            // A Cloud Function would be the standard way to handle this.
            toast({
                title: "Lưu ý",
                description: "Người dùng đã được xóa khỏi Firestore, nhưng tài khoản xác thực vẫn tồn tại. Trong một ứng dụng thực tế, bạn sẽ sử dụng Cloud Function để xóa tài khoản này một cách an toàn."
            });

            await batch.commit();
            
            toast({ title: "Thành công", description: `Người dùng ${deletingUser.name} đã được xóa.` });
            fetchData(); // Refresh data
        } catch(e) {
             console.error("Delete user error:", e);
             toast({ variant: "destructive", title: "Lỗi", description: "Không thể xóa người dùng." });
        } finally {
            setDeletingUser(null);
        }
    };

    const openEditForm = (user: User) => {
        setEditingUser(user);
        setIsFormOpen(true);
    };

    const openAddForm = () => {
        setEditingUser(null);
        toast({
            title: "Chức năng bị vô hiệu hóa",
            description: "Thêm người dùng mới hiện bị vô hiệu hóa trên máy khách. Vui lòng sử dụng Bảng điều khiển Firebase."
        });
        // setIsFormOpen(true); // Disabled for now
    };

    const filteredUsers = useMemo(() => {
        if (!loggedInUser) return [];

        let manageableUsers = users;
        // A manager can only see users within the groups they manage.
        if (loggedInUser.role === 'manager') {
            const managedGroupIds = loggedInUser.managedGroupIds || [];
            const managedGroups = groups.filter(g => managedGroupIds.includes(g.id));
            const managedUserIds = new Set<string>();
            managedGroups.forEach(g => {
                g.userIds.forEach(uid => managedUserIds.add(uid));
            });
            // Also include self
            managedUserIds.add(loggedInUser.id);
            manageableUsers = users.filter(u => managedUserIds.has(u.id));
        }

        if (filterGroupId === 'all') {
            return manageableUsers;
        }
        return manageableUsers.filter(user => user.groupIds?.includes(filterGroupId));
    }, [users, groups, filterGroupId, loggedInUser]);

    const manageableGroupsForFiltering = useMemo(() => {
        if (!loggedInUser) return [];
        if (loggedInUser.role === 'admin') return groups;
        if (loggedInUser.role === 'manager') {
            // A manager can filter by the groups they manage.
            return groups.filter(g => loggedInUser.managedGroupIds?.includes(g.id));
        }
        return [];
    }, [groups, loggedInUser]);

    if (loading || isLoadingData || !loggedInUser) {
        return (
            <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8">
                <div className="mx-auto max-w-4xl w-full space-y-4">
                    <Skeleton className="h-10 w-48" />
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-64 w-full" />
                </div>
            </div>
        );
    }

    return (
        <>
            <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
                <div className="mx-auto max-w-4xl">
                    <div className="flex justify-end gap-2 mb-4">
                         <Link href="/admin/data" passHref>
                            <Button variant="outline">
                                <Database className="mr-2" />
                                Xem dữ liệu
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
                        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-3xl font-bold text-primary">Quản lý người dùng</CardTitle>
                                <CardDescription>Thêm, sửa, xóa và quản lý vai trò người dùng.</CardDescription>
                            </div>
                            <Button onClick={openAddForm}>
                                <PlusCircle className="mr-2" />
                                Thêm người dùng
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="mb-4">
                                <Select value={filterGroupId} onValueChange={setFilterGroupId}>
                                    <SelectTrigger className="w-full sm:w-[280px]">
                                        <SelectValue placeholder="Lọc theo nhóm..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Tất cả các nhóm có thể quản lý</SelectItem>
                                        {manageableGroupsForFiltering.map(group => (
                                            <SelectItem key={group.id} value={group.id}>{group.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Người dùng</TableHead>
                                            <TableHead>Vai trò</TableHead>
                                            <TableHead className="hidden md:table-cell">Nhóm</TableHead>
                                            <TableHead><span className="sr-only">Hành động</span></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredUsers.length > 0 ? (
                                            filteredUsers.map(user => (
                                                <TableRow key={user.id}>
                                                    <TableCell className="font-medium">
                                                        <div className="flex items-center gap-3">
                                                            <Avatar>
                                                                <AvatarImage src={user.avatar} alt={user.name} />
                                                                <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                                                            </Avatar>
                                                            <div>
                                                                <p className="font-semibold">{user.name}</p>
                                                                <p className="text-sm text-muted-foreground">{user.email}</p>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell><Badge variant="secondary" className="capitalize">{user.role}</Badge></TableCell>
                                                    <TableCell className="hidden md:table-cell">
                                                        <div className="flex flex-wrap gap-1">
                                                            {user.groupIds.map(gid => {
                                                                const group = groups.find(g => g.id === gid);
                                                                return group ? <Badge key={gid} variant="outline">{group.name}</Badge> : null;
                                                            })}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" className="h-8 w-8 p-0">
                                                                    <span className="sr-only">Mở menu</span>
                                                                    <MoreHorizontal className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuLabel>Hành động</DropdownMenuLabel>
                                                                <DropdownMenuItem onClick={() => openEditForm(user)}>
                                                                    <Edit className="mr-2 h-4 w-4" />
                                                                    <span>Chỉnh sửa</span>
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                                                    onSelect={() => setDeletingUser(user)}
                                                                    disabled={user.id === loggedInUser.id || loggedInUser.role !== 'admin'}
                                                                >
                                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                                    <span>Xóa</span>
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={4} className="h-24 text-center">
                                                    Không tìm thấy người dùng nào.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </main>

            <UserForm
                isOpen={isFormOpen}
                onOpenChange={setIsFormOpen}
                user={editingUser}
                allGroups={groups}
                loggedInUserRole={loggedInUser.role}
                onUserUpdate={fetchData}
            />

            <AlertDialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Bạn có chắc chắn không?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Hành động này không thể được hoàn tác. Thao tác này sẽ xóa vĩnh viễn người dùng
                            <span className="font-bold"> {deletingUser?.name} </span>
                            khỏi cơ sở dữ liệu.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Hủy</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive hover:bg-destructive/90">Xóa</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
