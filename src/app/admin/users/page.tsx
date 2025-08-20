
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
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';

const userSchema = z.object({
  name: z.string({ required_error: "Missing 'name' column" }).min(1),
  email: z.string({ required_error: "Missing 'email' column" }).email("Invalid email"),
  password: z.string({ required_error: "Missing 'password' column" }).min(6, "Password must be at least 6 characters"),
  role: z.enum(["admin", "manager", "member"], { errorMap: () => ({ message: "Role must be 'admin', 'manager', or 'member'" }) }),
});

export default function UserManagementPage() {
    const { toast } = useToast();
    const { loggedInUser, users, projects, loading: dataLoading, deleteUser, editUser, createUsersFromExcel, addUsersToProject } = useData();
    
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [deletingUser, setDeletingUser] = useState<User | null>(null);
    const [filterProjectId, setFilterProjectId] = useState<string>('all');
    const [filterRole, setFilterRole] = useState<Role | 'all'>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
    const [bulkActionProjectId, setBulkActionProjectId] = useState<string>('');

    const handleUserUpdate = async (isNew: boolean, userData: Omit<User, 'id'>, id?: string) => {
        try {
            // User creation is handled by the form's server action. This is for edits.
            if (!isNew && id) {
                await editUser(id, userData);
                toast({ title: "Success", description: "User information has been updated." });
            }
            setIsFormOpen(false);
        } catch (error: any) {
            toast({ variant: "destructive", title: "Error", description: error.message });
        }
    };

    const handleDeleteUser = async () => {
        if (!deletingUser) return;
        if (deletingUser.id === loggedInUser?.id) {
            toast({ variant: "destructive", title: "Error", description: "You cannot delete yourself." });
            setDeletingUser(null);
            return;
        }

        try {
            await deleteUser(deletingUser.id);
            toast({ title: "Success", description: `User ${deletingUser.name} has been deleted.` });
        } catch(e) {
             console.error("Delete user error:", e);
             toast({ variant: "destructive", title: "Error", description: "Could not delete user. This requires server-side admin privileges." });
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
                    throw new Error(`Excel data error: [Row ${parseInt(firstError.path[0] as string) + 2}] ${firstError.message}`);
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
                        title: `Completed with ${errorCount} errors`,
                        description: `Successfully created ${successCount} users. First error: ${result.results.find(r=>!r.success)?.error}`,
                        duration: 10000,
                    });
                } else {
                     toast({
                        title: "Import Successful",
                        description: `Successfully created ${successCount} new users from the Excel file.`,
                    });
                }

            } catch (error: any) {
                toast({
                    variant: "destructive",
                    title: "File processing error",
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

    const handleBulkAddToProject = async () => {
        if (selectedUserIds.length === 0 || !bulkActionProjectId) {
            toast({
                variant: 'destructive',
                title: 'Action required',
                description: 'Please select at least one user and a project.',
            });
            return;
        }

        try {
            await addUsersToProject(selectedUserIds, bulkActionProjectId);
            const projectName = projects.find(p => p.id === bulkActionProjectId)?.name;
            toast({
                title: 'Success!',
                description: `${selectedUserIds.length} users have been added to the project "${projectName}".`,
            });
            setSelectedUserIds([]);
            setBulkActionProjectId('');
        } catch (error: any) {
             toast({
                variant: 'destructive',
                title: 'Error',
                description: `Could not add users to project: ${error.message}`,
            });
        }
    };

    const filteredUsers = useMemo(() => {
        if (!loggedInUser) return [];

        let manageableUsers: User[];
        // Admins see everyone.
        if (loggedInUser.role === 'admin') {
             manageableUsers = users;
        }
        // A manager can see users within the projects they manage, plus unassigned users.
        else if (loggedInUser.role === 'manager') {
            const managedProjectIds = new Set(loggedInUser.managedProjectIds || []);
            const userIdsInManagedProjects = new Set<string>();

            projects.forEach(p => {
                if (managedProjectIds.has(p.id)) {
                    p.userIds.forEach(uid => userIdsInManagedProjects.add(uid));
                }
            });

            // A manager should also see themselves and any users not in any project.
            manageableUsers = users.filter(u => 
                userIdsInManagedProjects.has(u.id) || 
                u.id === loggedInUser.id ||
                !u.projectIds || u.projectIds.length === 0
            );
        } else {
            // Members should not be on this page, but as a fallback, show an empty list.
            manageableUsers = [];
        }


        if (filterProjectId !== 'all') {
            manageableUsers = manageableUsers.filter(user => user.projectIds?.includes(filterProjectId));
        }
        
        if (filterRole !== 'all') {
            manageableUsers = manageableUsers.filter(user => user.role === filterRole);
        }

        if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            manageableUsers = manageableUsers.filter(user => 
                user.name.toLowerCase().includes(lowercasedQuery) ||
                user.email.toLowerCase().includes(lowercasedQuery)
            );
        }

        return manageableUsers;
    }, [users, projects, filterProjectId, filterRole, loggedInUser, searchQuery]);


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
                <div className="mx-auto w-4/5 w-full space-y-4">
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
                        <CardTitle>Not Authorized</CardTitle>
                        <CardDescription>You do not have permission to access this page.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Link href="/" passHref>
                           <Button>
                                <Home className="mr-2" />
                                Go to Homepage
                           </Button>
                        </Link>
                    </CardContent>
                 </Card>
            </div>
        )
    }

    const numSelected = selectedUserIds.length;
    const rowCount = filteredUsers.length;

    return (
        <>
            <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
                <div className="mx-auto w-4/5">
                    <div className="flex justify-end gap-2 mb-4">
                         {loggedInUser.role === 'admin' && (
                            <Link href="/admin/data" passHref>
                                <Button variant="outline">
                                    <Database className="mr-2" />
                                    View Data
                                </Button>
                            </Link>
                         )}
                         <Link href="/admin/projects" passHref>
                            <Button variant="outline">
                                <FolderKanban className="mr-2" />
                                Project Management
                            </Button>
                        </Link>
                        <Link href="/" passHref>
                            <Button variant="outline">
                                <Home className="mr-2" />
                                Home
                            </Button>
                        </Link>
                    </div>
                    <Card className="shadow-lg">
                        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-3xl font-bold text-primary">User Management</CardTitle>
                                <CardDescription>Add, edit, delete, and manage user roles.</CardDescription>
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
                                    Import from Excel
                                </Button>
                                <Button onClick={openAddForm} disabled={isImporting}>
                                    <PlusCircle className="mr-2" />
                                    Add User
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col sm:flex-row gap-4 mb-4">
                                <div className="relative flex-grow">
                                     <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                     <Input
                                        placeholder="Search by name or email..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10 w-full"
                                     />
                                </div>
                                <Select value={filterProjectId} onValueChange={setFilterProjectId}>
                                    <SelectTrigger className="w-full sm:w-[280px]">
                                        <SelectValue placeholder="Filter by project..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All manageable projects</SelectItem>
                                        {manageableProjectsForFiltering.map(project => (
                                            <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Select value={filterRole} onValueChange={(value) => setFilterRole(value as Role | 'all')}>
                                    <SelectTrigger className="w-full sm:w-[180px]">
                                        <SelectValue placeholder="Filter by role..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Roles</SelectItem>
                                        <SelectItem value="admin">Admin</SelectItem>
                                        <SelectItem value="manager">Manager</SelectItem>
                                        <SelectItem value="member">Member</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                             {numSelected > 0 && (
                                <div className="mb-4 p-3 rounded-md bg-secondary border flex flex-col sm:flex-row items-center gap-4">
                                    <div className="flex-1 text-sm font-medium">
                                        {numSelected} user{numSelected > 1 ? 's' : ''} selected.
                                    </div>
                                    <div className='flex items-center gap-2 w-full sm:w-auto'>
                                        <Select value={bulkActionProjectId} onValueChange={setBulkActionProjectId}>
                                            <SelectTrigger className="w-full sm:w-[240px]">
                                                <SelectValue placeholder="Add to project..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {projects.map(project => (
                                                    <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <Button onClick={handleBulkAddToProject}>
                                            Apply
                                        </Button>
                                    </div>
                                </div>
                            )}

                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-12">
                                                <Checkbox
                                                    checked={numSelected === rowCount && rowCount > 0}
                                                    indeterminate={numSelected > 0 && numSelected < rowCount}
                                                    onCheckedChange={(checked) => {
                                                        setSelectedUserIds(checked ? filteredUsers.map(u => u.id) : [])
                                                    }}
                                                />
                                            </TableHead>
                                            <TableHead className="w-[40%] sm:w-auto">User</TableHead>
                                            <TableHead>Role</TableHead>
                                            <TableHead className="hidden md:table-cell">Projects</TableHead>
                                            <TableHead><span className="sr-only">Actions</span></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredUsers.length > 0 ? (
                                            filteredUsers.map(user => (
                                                <TableRow key={user.id} data-state={selectedUserIds.includes(user.id) && "selected"}>
                                                    <TableCell>
                                                        <Checkbox
                                                            checked={selectedUserIds.includes(user.id)}
                                                            onCheckedChange={(checked) => {
                                                                setSelectedUserIds(
                                                                    checked
                                                                    ? [...selectedUserIds, user.id]
                                                                    : selectedUserIds.filter(id => id !== user.id)
                                                                )
                                                            }}
                                                        />
                                                    </TableCell>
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
                                                            {(user.projectIds || []).length > 0 ? 
                                                                (user.projectIds || []).map(pid => {
                                                                    const project = projects.find(p => p.id === pid);
                                                                    return project ? <Badge key={pid} variant="outline">{project.name}</Badge> : null;
                                                                }) :
                                                                <Badge variant="outline">Unassigned</Badge>
                                                            }
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" className="h-8 w-8 p-0">
                                                                    <span className="sr-only">Open menu</span>
                                                                    <MoreHorizontal className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                                <DropdownMenuItem onClick={() => openEditForm(user)}>
                                                                    <Edit className="mr-2 h-4 w-4" />
                                                                    <span>Edit</span>
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                                                    onSelect={() => setDeletingUser(user)}
                                                                    disabled={user.id === loggedInUser.id || loggedInUser.role !== 'admin'}
                                                                >
                                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                                    <span>Delete</span>
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={5} className="h-24 text-center">
                                                    No users found.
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
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the user
                            <span className="font-bold"> {deletingUser?.name} </span>
                             and their data from Firestore.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
