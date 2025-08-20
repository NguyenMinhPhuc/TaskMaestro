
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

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
    const [filterManagerId, setFilterManagerId] = useState<string>('all');

    useEffect(() => {
        setIsLoading(authLoading || dataLoading);
    }, [authLoading, dataLoading]);
    
    // Auth check
    useEffect(() => {
        if (!isLoading && (!loggedInUser || (loggedInUser.role !== 'admin' && loggedInUser.role !== 'manager'))) {
            router.push('/');
        }
    }, [loggedInUser, isLoading, router]);

    const handleProjectUpdate = async (isNew: boolean, projectData: Omit<Project, 'id' | 'managerIds'>, managerIds: string[], id?: string) => {
        try {
            if (isNew) {
                await addProject(projectData, managerIds);
                toast({ title: "Success", description: "New project has been created." });
            } else if (id) {
                await editProject(id, projectData, managerIds);
                toast({ title: "Success", description: "Project details have been updated." });
            }
            setIsFormOpen(false);
        } catch (error: any) {
            toast({ variant: "destructive", title: "Error", description: error.message });
        }
    };

    const handleDeleteProject = async () => {
        if (!deletingProject) return;

        try {
            await deleteProject(deletingProject.id);
            toast({ title: "Success", description: `Project ${deletingProject.name} has been deleted.` });
        } catch(e: any) {
             console.error("Delete project error:", e);
             toast({ variant: "destructive", title: "Error", description: `Could not delete project. ${e.message}` });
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

    const managers = useMemo(() => {
        return users.filter(u => u.role === 'manager');
    }, [users]);
    
    const manageableProjects = useMemo(() => {
         if (!loggedInUser) return [];

         let filteredProjects: Project[] = [];
         if (loggedInUser.role === 'admin') {
            filteredProjects = projects;
         } else if (loggedInUser.role === 'manager') {
            const managedProjectIds = new Set(loggedInUser.managedProjectIds || []);
            filteredProjects = projects.filter(p => managedProjectIds.has(p.id));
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

         if (loggedInUser.role === 'admin' && filterManagerId !== 'all') {
            filteredProjects = filteredProjects.filter(project => 
                (project.managerIds || []).includes(filterManagerId)
            );
         }

         return filteredProjects;
    }, [projects, loggedInUser, showEndedProjects, searchQuery, filterManagerId]);
     
    const usersMap = useMemo(() => {
        return users.reduce((acc, user) => {
            acc[user.id] = user;
            return acc;
        }, {} as Record<string, User>);
    }, [users]);
    
    const projectManagersMap = useMemo(() => {
        const map = new Map<string, User[]>();
        projects.forEach(project => {
            const managers = (project.managerIds || []).map(id => usersMap[id]).filter(Boolean);
            map.set(project.id, managers);
        });
        return map;
    }, [projects, usersMap]);

    const isProjectEnded = (project: Project) => {
        if (!project.endDate) return false;
        const today = new Date();
        today.setHours(0,0,0,0);
        return new Date(project.endDate) < today;
    };

    if (isLoading || !loggedInUser) {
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

    return (
        <>
            <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
                <div className="mx-auto w-4/5">
                    <div className="flex justify-end gap-2 mb-4">
                         <Link href="/admin/users" passHref>
                            <Button variant="outline">
                                <UserCog className="mr-2" />
                                User Management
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
                                <CardTitle className="text-3xl font-bold text-primary">Project Management</CardTitle>
                                <CardDescription>Add, edit, and delete projects.</CardDescription>
                            </div>
                            <Button onClick={openAddForm}>
                                <PlusCircle className="mr-2" />
                                Add Project
                            </Button>
                        </CardHeader>
                        <CardContent>
                             <div className="flex flex-col sm:flex-row gap-4 mb-4 items-center">
                                <div className="relative flex-grow">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search by project name..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-10 w-full"
                                    />
                                </div>
                                {loggedInUser.role === 'admin' && (
                                    <Select value={filterManagerId} onValueChange={setFilterManagerId}>
                                        <SelectTrigger className="w-full sm:w-[240px]">
                                            <SelectValue placeholder="Filter by manager..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Managers</SelectItem>
                                            {managers.map(manager => (
                                                <SelectItem key={manager.id} value={manager.id}>{manager.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                                <div className="flex items-center space-x-2 flex-shrink-0">
                                    <Switch
                                        id="show-ended-projects"
                                        checked={showEndedProjects}
                                        onCheckedChange={setShowEndedProjects}
                                    />
                                    <Label htmlFor="show-ended-projects">Show ended projects</Label>
                                </div>
                            </div>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Project Name</TableHead>
                                            <TableHead>Managers</TableHead>
                                            <TableHead>Members</TableHead>
                                            <TableHead>Start Date</TableHead>
                                            <TableHead>End Date</TableHead>
                                            <TableHead><span className="sr-only">Actions</span></TableHead>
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
                                                                <Badge variant="outline">None</Badge>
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
                                                                    <Badge variant="outline">None</Badge>
                                                                )}
                                                            </div>
                                                        </TableCell>
                                                        <TableCell>
                                                            {project.startDate ? format(new Date(project.startDate), 'MM/dd/yyyy') : 'N/A'}
                                                        </TableCell>
                                                        <TableCell>
                                                            {project.endDate ? format(new Date(project.endDate), 'MM/dd/yyyy') : 'N/A'}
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
                                                                    <DropdownMenuItem onClick={() => openEditForm(project)}>
                                                                        <Edit className="mr-2 h-4 w-4" />
                                                                        <span>Edit</span>
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                                                        onSelect={() => setDeletingProject(project)}
                                                                        disabled={loggedInUser.role !== 'admin'}
                                                                    >
                                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                                        <span>Delete</span>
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
                                                    No projects found.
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
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the project
                            <span className="font-bold"> {deletingProject?.name} </span>.
                            All tasks within this project will also be deleted.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteProject} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

    