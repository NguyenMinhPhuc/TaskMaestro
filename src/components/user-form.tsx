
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

const formSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  username: z.string().min(1, "Tên đăng nhập không được để trống."),
  password: z.string().optional(),
  role: z.enum(["admin", "manager", "member"]),
  groupIds: z.array(z.string()).min(1, "Phải chọn ít nhất một nhóm."),
  managedGroupIds: z.array(z.string()).optional(),
}).refine(data => {
    // If role is manager, they must manage at least one group.
    if (data.role === 'manager' && (!data.managedGroupIds || data.managedGroupIds.length === 0)) {
        return false;
    }
    return true;
}, {
    message: "Quản lý phải được giao ít nhất một nhóm để quản lý.",
    path: ["managedGroupIds"],
});

type UserFormValues = z.infer<typeof formSchema>;

interface UserFormProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    onSubmit: (data: User | Omit<User, 'id'>) => void;
    user: User | null;
    allGroups: Group[];
    loggedInUserRole: Role;
}

export function UserForm({ isOpen, onOpenChange, onSubmit, user, allGroups, loggedInUserRole }: UserFormProps) {
    const form = useForm<UserFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: '',
            username: '',
            password: '',
            role: 'member',
            groupIds: [],
            managedGroupIds: [],
        },
    });

    useEffect(() => {
        if (user) {
            form.reset({
                name: user.name,
                username: user.username,
                password: '',
                role: user.role,
                groupIds: user.groupIds || [],
                managedGroupIds: user.managedGroupIds || [],
            });
        } else {
            form.reset({
                name: '',
                username: '',
                password: '',
                role: 'member',
                groupIds: [],
                managedGroupIds: [],
            });
        }
    }, [user, form, isOpen]);

    const handleFormSubmit = (data: UserFormValues) => {
        const submissionData = {
            ...data,
            avatar: `https://placehold.co/32x32.png` // Default avatar for now
        };

        if (user) {
            // Editing existing user
            const finalData: User = {
                ...(user),
                ...submissionData,
                password: data.password ? data.password : user.password,
            };
            onSubmit(finalData);
        } else {
            // Creating new user
            if (!data.password) {
                 form.setError("password", { type: "manual", message: "Mật khẩu là bắt buộc cho người dùng mới." });
                 return;
            }
            const finalData: Omit<User, 'id'> = submissionData;
            onSubmit(finalData);
        }
    };
    
    const role = form.watch("role");

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle>{user ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}</DialogTitle>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4 max-h-[80vh] overflow-y-auto p-2">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Họ và Tên</FormLabel>
                                    <FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="username"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Tên đăng nhập</FormLabel>
                                    <FormControl><Input placeholder="e.g., johndoe" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="password"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Mật khẩu</FormLabel>
                                    <FormControl><Input type="password" placeholder={user ? "Để trống để không thay đổi" : "••••••••"} {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="role"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Vai trò</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value} disabled={loggedInUserRole !== 'admin'}>
                                        <FormControl><SelectTrigger><SelectValue placeholder="Chọn một vai trò" /></SelectTrigger></FormControl>
                                        <SelectContent>
                                            <SelectItem value="member">Thành viên</SelectItem>
                                            <SelectItem value="manager">Quản lý</SelectItem>
                                            <SelectItem value="admin">Quản trị viên</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="groupIds"
                            render={() => (
                                <FormItem>
                                    <FormLabel>Là thành viên của Nhóm</FormLabel>
                                    <div className="space-y-2 rounded-md border p-4">
                                        {allGroups.map((group) => (
                                            <FormField
                                                key={group.id}
                                                control={form.control}
                                                name="groupIds"
                                                render={({ field }) => {
                                                    return (
                                                        <FormItem key={group.id} className="flex flex-row items-start space-x-3 space-y-0">
                                                            <FormControl>
                                                                <Checkbox
                                                                    checked={field.value?.includes(group.id)}
                                                                    onCheckedChange={(checked) => {
                                                                        return checked
                                                                            ? field.onChange([...(field.value || []), group.id])
                                                                            : field.onChange(field.value?.filter((value) => value !== group.id));
                                                                    }}
                                                                />
                                                            </FormControl>
                                                            <FormLabel className="font-normal">{group.name}</FormLabel>
                                                        </FormItem>
                                                    );
                                                }}
                                            />
                                        ))}
                                    </div>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        
                        {role === 'manager' && (
                             <FormField
                                control={form.control}
                                name="managedGroupIds"
                                render={() => (
                                    <FormItem>
                                        <FormLabel>Quản lý các Nhóm</FormLabel>
                                        <div className="space-y-2 rounded-md border p-4">
                                            {allGroups.map((group) => (
                                                <FormField
                                                    key={group.id}
                                                    control={form.control}
                                                    name="managedGroupIds"
                                                    render={({ field }) => {
                                                        return (
                                                            <FormItem key={group.id} className="flex flex-row items-start space-x-3 space-y-0">
                                                                <FormControl>
                                                                    <Checkbox
                                                                        checked={field.value?.includes(group.id)}
                                                                        onCheckedChange={(checked) => {
                                                                            return checked
                                                                                ? field.onChange([...(field.value || []), group.id])
                                                                                : field.onChange(field.value?.filter((value) => value !== group.id));
                                                                        }}
                                                                    />
                                                                </FormControl>
                                                                <FormLabel className="font-normal">{group.name}</FormLabel>
                                                            </FormItem>
                                                        );
                                                    }}
                                                />
                                            ))}
                                        </div>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}

                        <DialogFooter>
                            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Hủy</Button>
                            <Button type="submit">Lưu thay đổi</Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
