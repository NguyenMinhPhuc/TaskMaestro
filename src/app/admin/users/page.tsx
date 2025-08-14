
"use client";

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { User, Project, Role } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, PlusCircle, Trash2, Edit, Home, Database, FolderKanban, Upload, Loader2, Search } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { UserForm } from '@/components/user-form';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { useData } from '@/hooks/use-data';
import * as XLSX from 'xlsx';
import { z } from 'zod';
import { Input } from '@/components/ui/input';

const userSchema = z.object({
  name: z.string({ required_error: "Thiếu cột 'name'" }).min(1),
  email: z.string({ required_error: "Thiếu cột 'email'" }).email("Email không hợp lệ"),
  password: z.string({ required_error: "Thiếu cột 'password'" }).min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  role: z.enum(["admin", "manager", "member"], { errorMap: () => ({ message: "Vai trò phải là 'admin', 'manager', hoặc 'member'" }) }),
});

export default function UserManagementPage() {
    const { toast } = useToast();
    const { loggedInUser, users, projects, loading: dataLoading, deleteUser, editUser, createUsersFromExcel } = useData();
    
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [deletingUser, setDeletingUser] = useState<User | null>(null);
    const [filterProjectId, setFilterProjectId] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState('');
    
    const handleUserUpdate = async (isNew: boolean, userData: Omit<User, 'id'>, id?: string) => {
        try {
            // User creation is handled by the form's server action. This is for edits.
            if (!isNew && id) {
                await editUser(id, userData);
                toast({ title: "Thành công", description: "Thông tin người dùng đã được cập nhật." });
            }
            setIsFormOpen(false);
        } catch (error: any) {
            toast({ variant: "destructive", title: "Lỗi", description: error.message });
        }
    };

    const handleDeleteUser = async () => {
        if (!deletingUser) return;
        if (deletingUser.id === loggedInUser?.id) {
            toast({ variant: "destructive", title: "Lỗi", description: "Bạn không thể xóa chính mình." });
            setDeletingUser(null);
            return;
        }

        try {
            await deleteUser(deletingUser.id);
            toast({ title: "Thành công", description: `Người dùng ${deletingUser.name} đã được xóa.` });
        } catch(e) {
             console.error("Delete user error:", e);
             toast({ variant: "destructive", title: "Lỗi", description: "Không thể xóa người dùng. Chức năng này yêu cầu quyền quản trị viên ở phía máy chủ." });
        } finally {
            setDeletingUser(null);
        }
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            setIsImporting(true);
            try {
                const data = e.target?.result;
                const workbook = XLSX.read(data, { type: 'array' });
                const sheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[sheetName];
                const json = XLSX.utils.sheet_to_json(worksheet) as any[];

                const validation = z.array(userSchema).safeParse(json);

                if (!validation.success) {
                    const firstError = validation.error.errors[0];
                    throw new Error(`Lỗi dữ liệu Excel: [Hàng ${parseInt(firstError.path[0] as string) + 2}] ${firstError.message}`);
                }

                const usersToCreate = validation.data.map(u => ({
                    ...u,
                    username: u.email.split('@')[0],
                    avatar: `https://placehold.co/32x32.png`,
                }));

                const result = await createUsersFromExcel(usersToCreate);
                
                const successCount = result.results.filter(r => r.success).length;
                const errorCount = result.results.length - successCount;

                if (errorCount > 0) {
                     toast({
                        variant: "destructive",
                        title: `Hoàn thành với ${errorCount} lỗi`,
                        description: `Đã tạo thành công ${successCount} người dùng. Lỗi đầu tiên: ${result.results.find(r=>!r.success)?.error}`,
                        duration: 10000,
                    });
                } else {
                     toast({
                        title: "Nhập thành công",
                        description: `Đã tạo thành công ${successCount} người dùng mới từ file Excel.`,
                    });
                }

            } catch (error: any) {
                toast({
                    variant: "destructive",
                    title: "Lỗi xử lý file",
                    description: error.message,
                });
            } finally {
                setIsImporting(false);
                // Reset file input
                if(fileInputRef.current) fileInputRef.current.value = "";
            }
        };
        reader.readAsArrayBuffer(file);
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
        if (!loggedInUser) return [];

        let manageableUsers = users;
        // Admins see everyone.
        if (loggedInUser.role === 'admin') {
             manageableUsers = users;
        }
        // A manager can see users within the projects they have access to (manage or member)
        else if (loggedInUser.role === 'manager') {
            const accessibleProjectIds = new Set([
                ...(loggedInUser.managedProjectIds || []),
                ...(loggedInUser.projectIds || []),
            ]);
            
            const userIdsInAccessibleProjects = new Set<string>();
            projects.forEach(p => {
                if (accessibleProjectIds.has(p.id)) {
                    p.userIds.forEach(uid => userIdsInAccessibleProjects.add(uid));
                }
            });

            // A manager should see themselves
            userIdsInAccessibleProjects.add(loggedInUser.id);
            
            manageableUsers = users.filter(u => userIdsInAccessibleProjects.has(u.id));
        }

        if (filterProjectId !== 'all') {
            manageableUsers = manageableUsers.filter(user => user.projectIds?.includes(filterProjectId));
        }

        if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            manageableUsers = manageableUsers.filter(user => 
                user.name.toLowerCase().includes(lowercasedQuery) ||
                user.email.toLowerCase().includes(lowercasedQuery)
            );
        }

        return manageableUsers;
    }, [users, projects, filterProjectId, loggedInUser, searchQuery]);

    const manageableProjectsForFiltering = useMemo(() => {
        if (!loggedInUser) return [];
        // Admin can filter by any project
        if (loggedInUser.role === 'admin') return projects;
        // A manager can filter by the projects they manage.
        if (loggedInUser.role === 'manager') {
            return projects.filter(p => loggedInUser.managedProjectIds?.includes(p.id));
        }
        return [];
    }, [projects, loggedInUser]);

    if (dataLoading || !loggedInUser) {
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
    
    // Authorization check: Only admins and managers can see this page.
    // This check is secondary to the one in RootLayout but good for explicit protection.
    if (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager') {
        return (
            <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8 flex items-center justify-center">
                 <Card>
                    <CardHeader>
                        <CardTitle>Không được phép</CardTitle>
                        <CardDescription>Bạn không có quyền truy cập trang này.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Link href="/" passHref>
                           <Button>
                                <Home className="mr-2" />
                                Về trang chủ
                           </Button>
                        </Link>
                    </CardContent>
                 </Card>
            </div>
        )
    }

    return (
        <>
            <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
                <div className="mx-auto max-w-4xl">
                    <div className="flex justify-end gap-2 mb-4">
                         {loggedInUser.role === 'admin' && (
                            <Link href="/admin/data" passHref>
                                <Button variant="outline">
                                    <Database className="mr-2" />
                                    Xem dữ liệu
                                </Button>
                            </Link>
                         )}
                         <Link href="/admin/projects" passHref>
                            <Button variant="outline">
                                <FolderKanban className="mr-2" />
                                Quản lý dự án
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
                            <div className="flex items-center gap-2">
                                 <Input
                                    type="file"
                                    ref={fileInputRef}
                                    className="hidden"
                                    accept=".xlsx, .xls"
                                    onChange={handleFileChange}
                                />
                                <Button
                                    variant="outline"
                                    onClick={() => fileInputRef.current?.click()}
                                    disabled={isImporting}
                                >
                                    {isImporting ? <Loader2 className="mr-2 animate-spin" /> : <Upload className="mr-2" />}
                                    Nhập từ Excel
                                </Button>
                                <Button onClick={openAddForm} disabled={isImporting}>
                                    <PlusCircle className="mr-2" />
                                    Thêm người dùng
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col sm:flex-row gap-4 mb-4">
                                <div className="relative flex-grow">
                                     <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                     <Input
                                        placeholder="Tìm kiếm theo tên hoặc email..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10 w-full"
                                     />
                                </div>
                                <Select value={filterProjectId} onValueChange={setFilterProjectId}>
                                    <SelectTrigger className="w-full sm:w-[280px]">
                                        <SelectValue placeholder="Lọc theo dự án..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Tất cả các dự án có thể quản lý</SelectItem>
                                        {manageableProjectsForFiltering.map(project => (
                                            <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[40%] sm:w-auto">Người dùng</TableHead>
                                            <TableHead>Vai trò</TableHead>
                                            <TableHead className="hidden md:table-cell">Dự án</TableHead>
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
                                                                <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell><Badge variant="secondary" className="capitalize">{user.role}</Badge></TableCell>
                                                    <TableCell className="hidden md:table-cell">
                                                        <div className="flex flex-wrap gap-1">
                                                            {(user.projectIds || []).map(pid => {
                                                                const project = projects.find(p => p.id === pid);
                                                                return project ? <Badge key={pid} variant="outline">{project.name}</Badge> : null;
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
                allProjects={projects}
                loggedInUserRole={loggedInUser.role}
                onUserUpdate={handleUserUpdate}
            />

            <AlertDialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Bạn có chắc chắn không?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Hành động này không thể được hoàn tác. Thao tác này sẽ xóa vĩnh viễn người dùng
                            <span className="font-bold"> {deletingUser?.name} </span>
                             và dữ liệu của họ từ Firestore.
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
