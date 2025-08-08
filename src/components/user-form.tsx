
"use client";

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import type { User, Group, Role } from '@/lib/types';
import { ScrollArea } from './ui/scroll-area';

// Separate schemas for new vs. existing user to handle password requirement
const newUserSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự."),
  role: z.enum(["admin", "manager", "member"]),
  groupIds: z.array(z.string()).min(1, "Phải chọn ít nhất một nhóm."),
  managedGroupIds: z.array(z.string()).optional(),
  avatar: z.string().url().optional(),
});

const existingUserSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  // Password is not required when editing
  role: z.enum(["admin", "manager", "member"]),
  groupIds: z.array(z.string()).min(1, "Phải chọn ít nhất một nhóm."),
  managedGroupIds: z.array(z.string()).optional(),
  avatar: z.string().url().optional(),
});


const formSchema = (isNew: boolean) => (isNew ? newUserSchema : existingUserSchema).refine(data => {
    if (data.role === 'manager' && (!data.managedGroupIds || data.managedGroupIds.length === 0)) {
        return false;
    }
    return true;
}, {
    message: "Quản lý phải được giao ít nhất một nhóm để quản lý.",
    path: ["managedGroupIds"],
});


type UserFormValues = z.infer<returnType<typeof formSchema>>;

interface UserFormProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    user: User | null;
    allGroups: Group[];
    loggedInUserRole: Role;
    onUserUpdate: (isNew: boolean, data: Omit<User, 'id'>, id?: string) => void;
}

export function UserForm({ isOpen, onOpenChange, user, allGroups, loggedInUserRole, onUserUpdate }: UserFormProps) {
    const isNewUser = user === null;

    const form = useForm<UserFormValues>({
        // @ts-ignore
        resolver: zodResolver(formSchema(isNewUser)),
        defaultValues: {
            name: '',
            email: '',
            role: 'member',
            groupIds: [],
            managedGroupIds: [],
            password: '',
        },
    });

    useEffect(() => {
        if (isOpen) {
            if (user) {
                form.reset({
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    groupIds: user.groupIds || [],
                    managedGroupIds: user.managedGroupIds || [],
                });
            } else {
                form.reset({
                    name: '',
                    email: '',
                    role: 'member',
                    groupIds: [],
                    managedGroupIds: [],
                    password: '',
                });
            }
        }
    }, [user, form, isOpen]);

    const handleFormSubmit = (data: UserFormValues) => {
        const password = 'password' in data ? data.password : undefined;

        const userData: Omit<User, 'id'> = {
            username: data.email.split('@')[0],
            name: data.name,
            email: data.email,
            role: data.role,
            groupIds: data.groupIds,
            managedGroupIds: data.role === 'manager' ? data.managedGroupIds : [],
            avatar: user?.avatar || `https://placehold.co/32x32.png`,
            ...(password && { password }), // Only include password if it exists
        };
        onUserUpdate(isNewUser, userData, user?.id);
    };
    
    const role = form.watch("role");

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{user ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">
                        <ScrollArea className="h-[60vh] p-4">
                            <div className="space-y-4">
                                <FormField control={form.control} name="name" render={({ field }) => (
                                    <FormItem><FormLabel>Họ và Tên</FormLabel><FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl><FormMessage /></FormItem>
                                )}/>
                                <FormField control={form.control} name="email" render={({ field }) => (
                                    <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" placeholder="e.g., john@example.com" {...field} disabled={!isNewUser} /></FormControl><FormMessage /></FormMessage></FormItem>
                                )}/>
                                {isNewUser && (
                                     <FormField control={form.control} name="password" render={({ field }) => (
                                        <FormItem><FormLabel>Mật khẩu</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>
                                    )}/>
                                )}
                                <FormField control={form.control} name="role" render={({ field }) => (
                                    <FormItem><FormLabel>Vai trò</FormLabel>
                                        <Select onValueChange={field.onChange} value={field.value} disabled={loggedInUserRole !== 'admin'}>
                                            <FormControl><SelectTrigger><SelectValue placeholder="Chọn một vai trò" /></SelectTrigger></FormControl>
                                            <SelectContent>
                                                <SelectItem value="member">Thành viên</SelectItem>
                                                <SelectItem value="manager">Quản lý</SelectItem>
                                                <SelectItem value="admin">Quản trị viên</SelectItem>
                                            </SelectContent>
                                        </Select><FormMessage />
                                    </FormItem>
                                )}/>

                                <FormField control={form.control} name="groupIds" render={() => (
                                    <FormItem><FormLabel>Là thành viên của Nhóm</FormLabel>
                                        <div className="space-y-2 rounded-md border p-4 max-h-40 overflow-y-auto">
                                            {allGroups.map((group) => (
                                                <FormField key={group.id} control={form.control} name="groupIds" render={({ field }) => (
                                                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                                                        <FormControl>
                                                            <Checkbox
                                                                checked={field.value?.includes(group.id)}
                                                                onCheckedChange={(checked) => checked ? field.onChange([...(field.value || []), group.id]) : field.onChange(field.value?.filter((value) => value !== group.id))}
                                                            />
                                                        </FormControl>
                                                        <FormLabel className="font-normal">{group.name}</FormLabel>
                                                    </FormItem>
                                                )}/>
                                            ))}
                                        </div><FormMessage />
                                    </FormItem>
                                )}/>
                                
                                {role === 'manager' && (
                                     <FormField control={form.control} name="managedGroupIds" render={() => (
                                        <FormItem><FormLabel>Quản lý các Nhóm</FormLabel>
                                            <div className="space-y-2 rounded-md border p-4 max-h-40 overflow-y-auto">
                                                {allGroups.map((group) => (
                                                    <FormField key={group.id} control={form.control} name="managedGroupIds" render={({ field }) => (
                                                        <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                                                            <FormControl>
                                                                <Checkbox
                                                                    checked={field.value?.includes(group.id)}
                                                                    onCheckedChange={(checked) => checked ? field.onChange([...(field.value || []), group.id]) : field.onChange(field.value?.filter((value) => value !== group.id))}
                                                                />
                                                            </FormControl>
                                                            <FormLabel className="font-normal">{group.name}</FormLabel>
                                                        </FormItem>
                                                    )}/>
                                                ))}
                                            </div><FormMessage />
                                        </FormItem>
                                    )}/>
                                )}
                            </div>
                        </ScrollArea>
                        <DialogFooter className="pr-4">
                            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Hủy</Button>
                            <Button type="submit">Lưu thay đổi</Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
