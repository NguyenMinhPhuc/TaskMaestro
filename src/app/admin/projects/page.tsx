
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { Project, User, Role } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MoreHorizontal, PlusCircle, Trash2, Edit, Home, UserCog, Search } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ProjectForm } from '@/components/project-form';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { useData } from '@/hooks/use-data';
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { format } from 'date-fns';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';

export default function ProjectManagementPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { authLoading } = useAuth();
    const { loggedInUser, users, projects, loading: dataLoading, addProject, editProject, deleteProject } = useData();

    const [isLoading, setIsLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingProject, setEditingProject] = useState<Project | null>(null);
    const [deletingProject, setDeletingProject] = useState<Project | null>(null);
    const [showEndedProjects, setShowEndedProjects] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
        setIsLoading(authLoading || dataLoading);
    }, [authLoading, dataLoading]);
    
    // Auth check
    useEffect(() => {
        if (!isLoading && (!loggedInUser || (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager'))) {
            router.push('/');
        }
    }, [loggedInUser, isLoading, router]);

    const handleProjectUpdate = async (isNew: boolean, projectData: Omit<Project, 'id'>, managerIds: string[], id?: string) => {
        try {
            if (isNew) {
                await addProject(projectData, managerIds);
                toast({ title: "Thành công", description: "Dự án mới đã được tạo." });
            } else if (id) {
                await editProject(id, projectData, managerIds);
                toast({ title: "Thành công", description: "Thông tin dự án đã được cập nhật." });
            }
            setIsFormOpen(false);
        } catch (error: any) {
            toast({ variant: "destructive", title: "Lỗi", description: error.message });
        }
    };

    const handleDeleteProject = async () => {
        if (!deletingProject) return;

        try {
            await deleteProject(deletingProject.id);
            toast({ title: "Thành công", description: `Dự án ${deletingProject.name} đã được xóa.` });
        } catch(e: any) {
             console.error("Delete project error:", e);
             toast({ variant: "destructive", title: "Lỗi", description: `Không thể xóa dự án. ${e.message}` });
        } finally {
            setDeletingProject(null);
        }
    };

    const openEditForm = (project: Project) => {
        setEditingProject(project);
        setIsFormOpen(true);
    };

    const openAddForm = () => {
        setEditingProject(null);
        setIsFormOpen(true);
    };
    
    const manageableProjects = useMemo(() => {
         if (!loggedInUser) return [];

         let filteredProjects: Project[] = [];
         if (loggedInUser.role === 'admin') {
            filteredProjects = projects;
         } else if (loggedInUser.role === 'manager') {
            filteredProjects = projects.filter(p => loggedInUser.managedProjectIds?.includes(p.id));
         }

         if (!showEndedProjects) {
             filteredProjects = filteredProjects.filter(p => {
                if (!p.endDate) return true; // Always show projects without an end date
                const today = new Date();
                today.setHours(0,0,0,0);
                return new Date(p.endDate) >= today;
             });
         }
         
         if (searchQuery) {
            const lowercasedQuery = searchQuery.toLowerCase();
            filteredProjects = filteredProjects.filter(project => 
                project.name.toLowerCase().includes(lowercasedQuery)
            );
         }

         return filteredProjects;
    }, [projects, loggedInUser, showEndedProjects, searchQuery]);
     
    const usersMap = useMemo(() => {
        return users.reduce((acc, user) => {
            acc[user.id] = user;
            return acc;
        }, {} as Record<string, User>);
    }, [users]);
    
    const managers = useMemo(() => users.filter(u => u.role === 'manager'), [users]);
    const projectManagersMap = useMemo(() => {
        const map = new Map<string, User[]>();
        projects.forEach(project => {
            const projectManagers = managers.filter(manager => manager.managedProjectIds?.includes(project.id));
            map.set(project.id, projectManagers);
        });
        return map;
    }, [projects, managers]);

    const isProjectEnded = (project: Project) => {
        if (!project.endDate) return false;
        const today = new Date();
        today.setHours(0,0,0,0);
        return new Date(project.endDate) < today;
    };

    if (isLoading || !loggedInUser) {
        return (
            <div className="min-h-screen bg-background p-4 sm:p-6 md:p-8">
                <div className="mx-auto max-w-6xl w-full space-y-4">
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
                <div className="mx-auto max-w-6xl">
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
                        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-3xl font-bold text-primary">Quản lý dự án</CardTitle>
                                <CardDescription>Thêm, sửa, và xóa các dự án.</CardDescription>
                            </div>
                            <Button onClick={openAddForm}>
                                <PlusCircle className="mr-2" />
                                Thêm dự án
                            </Button>
                        </CardHeader>
                        <CardContent>
                             <div className="flex flex-col sm:flex-row gap-4 mb-4">
                                <div className="relative flex-grow">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Tìm kiếm tên dự án..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10 w-full"
                                    />
                                </div>
                                <div className="flex items-center space-x-2 flex-shrink-0">
                                    <Switch
                                        id="show-ended-projects"
                                        checked={showEndedProjects}
                                        onCheckedChange={setShowEndedProjects}
                                    />
                                    <Label htmlFor="show-ended-projects">Hiển thị các dự án đã kết thúc</Label>
                                </div>
                            </div>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Tên dự án</TableHead>
                                            <TableHead>Quản lý</TableHead>
                                            <TableHead>Thành viên</TableHead>
                                            <TableHead>Ngày bắt đầu</TableHead>
                                            <TableHead>Ngày kết thúc</TableHead>
                                            <TableHead><span className="sr-only">Hành động</span></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {manageableProjects.length > 0 ? (
                                            manageableProjects.map(project => {
                                                const managersOfProject = projectManagersMap.get(project.id) || [];
                                                const hasEnded = isProjectEnded(project);
                                                return (
                                                    <TableRow key={project.id} className={cn(hasEnded && "bg-muted/50 opacity-70")}>
                                                        <TableCell className="font-medium">{project.name}</TableCell>
                                                        <TableCell>
                                                            {managersOfProject.length > 0 ? (
                                                                <div className="flex items-center">
                                                                     {managersOfProject.map(manager => (
                                                                        <TooltipProvider key={manager.id}>
                                                                            <Tooltip>
                                                                                <TooltipTrigger asChild>
                                                                                    <Avatar className="-ml-2 h-8 w-8 border-2 border-background">
                                                                                        <AvatarImage src={manager.avatar} alt={manager.name} />
                                                                                        <AvatarFallback>{manager.name.charAt(0)}</AvatarFallback>
                                                                                    </Avatar>
                                                                                </TooltipTrigger>
                                                                                <TooltipContent>
                                                                                    <p>{manager.name}</p>
                                                                                </TooltipContent>
                                                                            </Tooltip>
                                                                        </TooltipProvider>
                                                                     ))}
                                                                </div>
                                                            ) : (
                                                                <Badge variant="outline">Chưa có</Badge>
                                                            )}
                                                        </TableCell>
                                                        <TableCell>
                                                            <div className="flex items-center">
                                                                {project.userIds.slice(0, 5).map(uid => usersMap[uid] ? (
                                                                    <TooltipProvider key={uid}>
                                                                        <Tooltip>
                                                                            <TooltipTrigger asChild>
                                                                                <Avatar className="-ml-2 h-8 w-8 border-2 border-background">
                                                                                    <AvatarImage src={usersMap[uid].avatar} alt={usersMap[uid].name} />
                                                                                    <AvatarFallback>{usersMap[uid].name.charAt(0)}</AvatarFallback>
                                                                                </Avatar>
                                                                            </TooltipTrigger>
                                                                            <TooltipContent>
                                                                                <p>{usersMap[uid].name}</p>
                                                                            </TooltipContent>
                                                                        </Tooltip>
                                                                    </TooltipProvider>
                                                                ) : null)}
                                                                {project.userIds.length > 5 && (
                                                                    <div className="-ml-2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-muted text-xs font-bold text-muted-foreground">
                                                                        +{project.userIds.length - 5}
                                                                    </div>
                                                                )}
                                                                {project.userIds.length === 0 && (
                                                                    <Badge variant="outline">Chưa có</Badge>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            {project.startDate ? format(new Date(project.startDate), 'dd/MM/yyyy') : 'N/A'}
                                                        </TableCell>
                                                        <TableCell>
                                                            {project.endDate ? format(new Date(project.endDate), 'dd/MM/yyyy') : 'N/A'}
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
                                                                    <DropdownMenuItem onClick={() => openEditForm(project)}>
                                                                        <Edit className="mr-2 h-4 w-4" />
                                                                        <span>Chỉnh sửa</span>
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                                                        onSelect={() => setDeletingProject(project)}
                                                                        disabled={loggedInUser.role !== 'admin'}
                                                                    >
                                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                                        <span>Xóa</span>
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </TableCell>
                                                    </TableRow>
                                                )
                                            })
                                        ) : (
                                            <TableRow>
                                                <TableCell colSpan={6} className="h-24 text-center">
                                                    Không tìm thấy dự án nào.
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

            <ProjectForm
                isOpen={isFormOpen}
                onOpenChange={setIsFormOpen}
                project={editingProject}
                allUsers={users}
                onProjectUpdate={handleProjectUpdate}
            />

            <AlertDialog open={!!deletingProject} onOpenChange={() => setDeletingProject(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Bạn có chắc chắn không?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Hành động này không thể được hoàn tác. Thao tác này sẽ xóa vĩnh viễn dự án
                            <span className="font-bold"> {deletingProject?.name} </span>.
                            Tất cả các công việc trong dự án này cũng sẽ bị xóa.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Hủy</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteProject} className="bg-destructive hover:bg-destructive/90">Xóa</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
