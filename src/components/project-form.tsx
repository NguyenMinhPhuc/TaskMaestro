
"use client";

import { useEffect, useMemo } from 'react';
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

const formSchema = z.object({
  name: z.string().min(1, "Tên dự án không được để trống."),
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
  onProjectUpdate: (isNew: boolean, data: Omit<Project, 'id'>, managerIds: string[], id?: string) => void;
}

export function ProjectForm({ isOpen, onOpenChange, project, allUsers, onProjectUpdate }: ProjectFormProps) {
    const isNewProject = project === null;
    const managers = useMemo(() => allUsers.filter(u => u.role === 'manager'), [allUsers]);

    const defaultValues = useMemo(() => {
        if (project) {
            const managersOfProject = managers.filter(m => m.managedProjectIds?.includes(project.id)).map(m => m.id);
            return {
                name: project.name || '',
                userIds: project.userIds || [],
                managerIds: managersOfProject,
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
    }, [project, managers]);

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
        onProjectUpdate(isNewProject, projectData, managerIds || [], project?.id);
        onOpenChange(false);
    };

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md grid-rows-[auto_minmax(0,1fr)_auto] p-0 max-h-[90vh]">
                <DialogHeader className="p-6">
                    <DialogTitle>{project ? 'Chỉnh sửa dự án' : 'Tạo dự án mới'}</DialogTitle>
                    <DialogDescription>
                        Đặt tên cho dự án, chỉ định người quản lý và thêm thành viên.
                    </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form id="project-form" onSubmit={form.handleSubmit(handleFormSubmit)} className="overflow-hidden">
                        <ScrollArea className="h-full px-6">
                            <div className="space-y-4 pb-4">
                                <FormField control={form.control} name="name" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Tên dự án</FormLabel>
                                    <FormControl><Input placeholder="e.g., Chiến dịch Marketing Quý 4" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                                )} />

                                <div className="grid grid-cols-2 gap-4">
                                <FormField control={form.control} name="startDate" render={({ field }) => (
                                    <FormItem>
                                    <FormLabel>Ngày bắt đầu</FormLabel>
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
                                    <FormLabel>Ngày kết thúc</FormLabel>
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
                                render={() => (
                                    <FormItem>
                                    <FormLabel>Chỉ định Quản lý</FormLabel>
                                    <p className="text-xs text-muted-foreground">Chọn một hoặc nhiều người dùng có vai trò 'Quản lý' để quản lý dự án này.</p>
                                    <ScrollArea className="rounded-md border p-4 max-h-52">
                                        {managers.length > 0 ? (
                                        managers.map((manager) => (
                                            <FormField
                                            key={manager.id}
                                            control={form.control}
                                            name="managerIds"
                                            render={({ field }) => (
                                                <FormItem className="flex flex-row items-center space-x-3 space-y-0 p-2 rounded-md hover:bg-secondary">
                                                <FormControl>
                                                    <Checkbox
                                                    checked={field.value?.includes(manager.id)}
                                                    onCheckedChange={(checked) => {
                                                        return checked
                                                        ? field.onChange([...(field.value || []), manager.id])
                                                        : field.onChange(
                                                            field.value?.filter(
                                                                (value) => value !== manager.id
                                                            )
                                                            );
                                                    }}
                                                    />
                                                </FormControl>
                                                <FormLabel className="font-normal flex-1 cursor-pointer">
                                                    <div className="flex items-center gap-2">
                                                        <Avatar className="h-6 w-6">
                                                            <AvatarImage src={manager.avatar} alt={manager.name} />
                                                            <AvatarFallback>{manager.name.charAt(0)}</AvatarFallback>
                                                        </Avatar>
                                                        <span>{manager.name}</span>
                                                    </div>
                                                </FormLabel>
                                                </FormItem>
                                            )}
                                            />
                                        ))
                                        ) : (
                                        <p className="text-sm text-muted-foreground text-center">Không có người dùng nào có vai trò 'Quản lý'.</p>
                                        )}
                                    </ScrollArea>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                                
                                <Separator />

                                <FormField
                                control={form.control}
                                name="userIds"
                                render={() => (
                                    <FormItem>
                                    <FormLabel>Thành viên</FormLabel>
                                    <p className="text-xs text-muted-foreground">Chọn thành viên sẽ làm việc trong dự án này.</p>
                                    <ScrollArea className="rounded-md border p-4 max-h-52">
                                        {allUsers.map((user) => (
                                        <FormField
                                            key={user.id}
                                            control={form.control}
                                            name="userIds"
                                            render={({ field }) => (
                                            <FormItem className="flex flex-row items-center space-x-3 space-y-0 p-2 rounded-md hover:bg-secondary">
                                                <FormControl>
                                                    <Checkbox
                                                    checked={field.value?.includes(user.id)}
                                                    onCheckedChange={(checked) => {
                                                        return checked
                                                        ? field.onChange([...(field.value || []), user.id])
                                                        : field.onChange(
                                                            field.value?.filter(
                                                                (value) => value !== user.id
                                                            )
                                                            );
                                                    }}
                                                    />
                                                </FormControl>
                                                <FormLabel className="font-normal flex-1 cursor-pointer">
                                                    <div className="flex items-center gap-2">
                                                        <Avatar className="h-6 w-6">
                                                            <AvatarImage src={user.avatar} alt={user.name} />
                                                            <AvatarFallback>{user.name.charAt(0)}</AvatarFallback>
                                                        </Avatar>
                                                        <span>{user.name}</span>
                                                        <span className="text-xs text-muted-foreground capitalize">({user.role})</span>
                                                    </div>
                                                </FormLabel>
                                                </FormItem>
                                            )}
                                        />
                                        ))}
                                    </ScrollArea>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                            </div>
                        </ScrollArea>
                    </form>
                </Form>
                <DialogFooter className="p-6 pt-4 border-t">
                    <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Hủy</Button>
                    <Button type="submit" form="project-form">Lưu dự án</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
