
"use client";

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import type { User, Project } from '@/lib/types';
import { ScrollArea } from './ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Separator } from './ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { cn } from '@/lib/utils';
import { Badge } from './ui/badge';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from './ui/command';
import { Check } from 'lucide-react';

const formSchema = z.object({
  name: z.string().min(1, "Project name cannot be empty."),
  userIds: z.array(z.string()).optional(),
  managerIds: z.array(z.string()).optional(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
});

type ProjectFormValues = z.infer<typeof formSchema>;

interface ProjectFormProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  project: Project | null;
  allUsers: User[];
  onProjectUpdate: (isNew: boolean, data: Omit<Project, 'id' | 'managerIds'>, managerIds: string[], id?: string) => void;
}

export function ProjectForm({ isOpen, onOpenChange, project, allUsers, onProjectUpdate }: ProjectFormProps) {
    const isNewProject = project === null;
    const managers = useMemo(() => allUsers.filter(u => u.role === 'manager'), [allUsers]);

    const defaultValues = useMemo(() => {
        if (project) {
            return {
                name: project.name || '',
                userIds: project.userIds || [],
                managerIds: project.managerIds || [],
                startDate: project.startDate || null,
                endDate: project.endDate || null,
            };
        }
        return {
            name: '',
            userIds: [],
            managerIds: [],
            startDate: null,
            endDate: null,
        };
    }, [project]);

    const form = useForm<ProjectFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues,
    });
    
    useEffect(() => {
        if (isOpen) {
            form.reset(defaultValues);
        }
    }, [isOpen, project, defaultValues, form]);


    const handleFormSubmit = (data: ProjectFormValues) => {
        const { managerIds, ...projectData } = data;
        onProjectUpdate(isNewProject, { ...projectData, userIds: projectData.userIds || [] }, managerIds || [], project?.id);
        onOpenChange(false);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl grid-rows-[auto_minmax(0,1fr)_auto] p-0 max-h-[90vh]">
                <DialogHeader className="p-6">
                    <DialogTitle>{project ? 'Edit Project' : 'Create New Project'}</DialogTitle>
                    <DialogDescription>
                        Set a name for the project, assign managers, and add members.
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form id="project-form" onSubmit={form.handleSubmit(handleFormSubmit)} className="overflow-hidden">
                        <ScrollArea className="h-full px-6">
                            <div className="space-y-4 pb-4">
                                <FormField control={form.control} name="name" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Project Name</FormLabel>
                                    <FormControl><Input placeholder="e.g., Q4 Marketing Campaign" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                                )} />

                                <div className="grid grid-cols-2 gap-4">
                                <FormField control={form.control} name="startDate" render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Start Date</FormLabel>
                                    <FormControl>
                                        <Input 
                                        type="date"
                                        {...field}
                                        value={field.value ?? ''}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="endDate" render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>End Date</FormLabel>
                                    <FormControl>
                                        <Input 
                                        type="date"
                                        {...field}
                                        value={field.value ?? ''}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                    </FormItem>
                                )} />
                                </div>

                                <Separator />

                                <FormField
                                    control={form.control}
                                    name="managerIds"
                                    render={({ field }) => (
                                        <FormItem>
                                        <FormLabel>Assign Managers</FormLabel>
                                         <Popover>
                                            <PopoverTrigger asChild>
                                            <FormControl>
                                                <Button
                                                variant="outline"
                                                role="combobox"
                                                className={cn(
                                                    "w-full justify-between h-auto",
                                                    !field.value?.length && "text-muted-foreground"
                                                )}
                                                >
                                                <div className="flex gap-1 flex-wrap">
                                                    {(field.value || []).map((id) => {
                                                    const user = managers.find(m => m.id === id);
                                                    return user ? (
                                                        <Badge
                                                        variant="secondary"
                                                        key={id}
                                                        className="mr-1"
                                                        >
                                                        {user.name}
                                                        </Badge>
                                                    ) : null;
                                                    })}
                                                    {!field.value?.length && "Select managers"}
                                                </div>
                                                </Button>
                                            </FormControl>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                            <Command>
                                                <CommandInput placeholder="Find manager..." />
                                                <CommandList>
                                                <CommandEmpty>No managers found.</CommandEmpty>
                                                <CommandGroup>
                                                    {managers.map((manager) => (
                                                    <CommandItem
                                                        value={manager.name}
                                                        key={manager.id}
                                                        onSelect={() => {
                                                        const currentIds = field.value || [];
                                                        const newIds = currentIds.includes(manager.id)
                                                            ? currentIds.filter(id => id !== manager.id)
                                                            : [...currentIds, manager.id];
                                                        form.setValue("managerIds", newIds, { shouldValidate: true });
                                                        }}
                                                    >
                                                        <Check
                                                        className={cn(
                                                            "mr-2 h-4 w-4",
                                                            (field.value || []).includes(manager.id)
                                                            ? "opacity-100"
                                                            : "opacity-0"
                                                        )}
                                                        />
                                                        <div className="flex items-center gap-2">
                                                            <Avatar className="h-6 w-6">
                                                                <AvatarImage src={manager.avatar} alt={manager.name} />
                                                                <AvatarFallback>{manager.name.charAt(0)}</AvatarFallback>
                                                            </Avatar>
                                                            <span>{manager.name}</span>
                                                        </div>
                                                    </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                                </CommandList>
                                            </Command>
                                            </PopoverContent>
                                        </Popover>
                                        <FormMessage />
                                        </FormItem>
                                    )}
                                />
                                
                                <Separator />

                                <FormField
                                    control={form.control}
                                    name="userIds"
                                    render={({ field }) => (
                                        <FormItem>
                                        <FormLabel>Members</FormLabel>
                                        <Popover>
                                            <PopoverTrigger asChild>
                                            <FormControl>
                                                <Button
                                                variant="outline"
                                                role="combobox"
                                                className={cn(
                                                    "w-full justify-between h-auto",
                                                    !field.value?.length && "text-muted-foreground"
                                                )}
                                                >
                                                <div className="flex gap-1 flex-wrap">
                                                    {(field.value || []).map((id) => {
                                                        const user = allUsers.find(u => u.id === id);
                                                        return user ? (
                                                            <Badge
                                                                variant="secondary"
                                                                key={id}
                                                                className="mr-1"
                                                            >
                                                            {user.name}
                                                            </Badge>
                                                        ) : null;
                                                    })}
                                                    {!field.value?.length && "Select members"}
                                                </div>
                                                </Button>
                                            </FormControl>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                                            <Command>
                                                <CommandInput placeholder="Find member..." />
                                                <CommandList>
                                                <CommandEmpty>No users found.</CommandEmpty>
                                                <CommandGroup>
                                                    {allUsers.map((user) => (
                                                    <CommandItem
                                                        value={user.name}
                                                        key={user.id}
                                                        onSelect={() => {
                                                            const currentIds = field.value || [];
                                                            const newIds = currentIds.includes(user.id)
                                                                ? currentIds.filter(id => id !== user.id)
                                                                : [...currentIds, user.id];
                                                            form.setValue("userIds", newIds, { shouldValidate: true });
                                                        }}
                                                    >
                                                        <Check
                                                            className={cn(
                                                                "mr-2 h-4 w-4",
                                                                (field.value || []).includes(user.id)
                                                                ? "opacity-100"
                                                                : "opacity-0"
                                                            )}
                                                        />
                                                        <div className="flex items-center gap-2">
                                                            <Avatar className="h-6 w-6">
                                                                <AvatarImage src={user.avatar} alt={user.name} />
                                                                <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                                                            </Avatar>
                                                            <span>{user.name}</span>
                                                            <span className="text-xs text-muted-foreground capitalize">({user.role})</span>
                                                        </div>
                                                    </CommandItem>
                                                    ))}
                                                </CommandGroup>
                                                </CommandList>
                                            </Command>
                                            </PopoverContent>
                                        </Popover>
                                        <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            </div>
                        </ScrollArea>
                    </form>
                </Form>
                <DialogFooter className="p-6 pt-4 border-t">
                    <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button type="submit" form="project-form">Save Project</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
