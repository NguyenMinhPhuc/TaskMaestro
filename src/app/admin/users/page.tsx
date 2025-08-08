
"use client";

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { User, Group, Role } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, PlusCircle, Trash2, Edit, Home } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { UserForm } from '@/components/user-form';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';

export default function UserManagementPage() {
    const router = useRouter();
    const { toast } = useToast();
    const [users, setUsers] = useState<User[]>([]);
    const [groups, setGroups] = useState<Group[]>([]);
    const [loggedInUser, setLoggedInUser] = useState<User | null>(null);
    const [isMounted, setIsMounted] = useState(false);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [deletingUser, setDeletingUser] = useState<User | null>(null);
    const [filterGroupId, setFilterGroupId] = useState<string>('all');

    const loadData = useCallback(() => {
        if (typeof window !== 'undefined') {
            const storedUsers = localStorage.getItem("users");
            setUsers(storedUsers ? JSON.parse(storedUsers) : []);
            const storedGroups = localStorage.getItem("groups");
            setGroups(storedGroups ? JSON.parse(storedGroups) : []);
        }
    }, []);

    useEffect(() => {
        const loggedInUserId = localStorage.getItem("loggedInUserId");
        if (!loggedInUserId) {
            router.push('/login');
            return;
        }

        const storedUsers = localStorage.getItem("users");
        const currentUser = storedUsers ? JSON.parse(storedUsers).find((u: User) => u.id === loggedInUserId) : null;
        if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'manager')) {
            router.push('/');
            return;
        }

        setLoggedInUser(currentUser);
        loadData();
        setIsMounted(true);
    }, [router, loadData]);

    const handleFormSubmit = (userData: Omit<User, 'id'> | User) => {
        let updatedUsers: User[];
        if ('id' in userData) { // Editing existing user
            updatedUsers = users.map(u => u.id === userData.id ? { ...u, ...userData } : u);
            toast({ title: "Thành công", description: "Thông tin người dùng đã được cập nhật." });
        } else { // Adding new user
            const newUser = { ...userData, id: crypto.randomUUID() };
            updatedUsers = [...users, newUser];
            toast({ title: "Thành công", description: "Người dùng mới đã được thêm." });
        }
        localStorage.setItem("users", JSON.stringify(updatedUsers));
        
        // Also update groups if user assignments changed
        const updatedGroups = groups.map(group => {
            const userIdsInGroup = updatedUsers.filter(u => u.groupIds.includes(group.id)).map(u => u.id);
            return {...group, userIds: userIdsInGroup};
        });
        localStorage.setItem("groups", JSON.stringify(updatedGroups));

        setUsers(updatedUsers);
        setGroups(updatedGroups);
        setIsFormOpen(false);
        setEditingUser(null);
    };

    const handleDeleteUser = () => {
        if (!deletingUser) return;
        if (deletingUser.id === loggedInUser?.id) {
            toast({ variant: "destructive", title: "Lỗi", description: "Bạn không thể xóa chính mình." });
            setDeletingUser(null);
            return;
        }

        const updatedUsers = users.filter(u => u.id !== deletingUser.id);
        const updatedGroups = groups.map(group => ({
            ...group,
            userIds: group.userIds.filter(id => id !== deletingUser.id)
        }));

        localStorage.setItem("users", JSON.stringify(updatedUsers));
        localStorage.setItem("groups", JSON.stringify(updatedGroups));
        setUsers(updatedUsers);
        setGroups(updatedGroups);
        toast({ title: "Thành công", description: `Người dùng ${deletingUser.name} đã được xóa.` });
        setDeletingUser(null);
    };

    const openEditForm = (user: User) => {
        setEditingUser(user);
        setIsFormOpen(true);
    };

    const openAddForm = () => {
        setEditingUser(null);
        setIsFormOpen(true);
    };

    const filteredUsers = useMemo(() => {
        let manageableUsers = users;
        if (loggedInUser?.role === 'manager') {
            const managedUserIds = new Set<string>();
            const managedGroups = groups.filter(g => loggedInUser.managedGroupIds?.includes(g.id));
            managedGroups.forEach(g => {
                g.userIds.forEach(uid => managedUserIds.add(uid));
            });
            manageableUsers = users.filter(u => managedUserIds.has(u.id));
        }

        if (filterGroupId === 'all') {
            return manageableUsers;
        }
        return manageableUsers.filter(user => user.groupIds?.includes(filterGroupId));
    }, [users, groups, filterGroupId, loggedInUser]);

    const manageableGroups = useMemo(() => {
        if (loggedInUser?.role === 'admin') return groups;
        if (loggedInUser?.role === 'manager') {
            return groups.filter(g => loggedInUser.managedGroupIds?.includes(g.id));
        }
        return [];
    }, [groups, loggedInUser]);

    if (!isMounted || !loggedInUser) {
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
                    <div className="flex justify-end mb-4">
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
                                        <SelectItem value="all">Tất cả các nhóm</SelectItem>
                                        {manageableGroups.map(group => (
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
                                                                <p className="text-sm text-muted-foreground">{user.username}</p>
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
                                                                    disabled={user.id === loggedInUser.id}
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
                onSubmit={handleFormSubmit}
                user={editingUser}
                allGroups={groups}
                loggedInUserRole={loggedInUser.role}
            />

            <AlertDialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Bạn có chắc chắn không?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Hành động này không thể được hoàn tác. Thao tác này sẽ xóa vĩnh viễn người dùng
                            <span className="font-bold"> {deletingUser?.name} </span>
                            và xóa họ khỏi tất cả các nhóm.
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
