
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
import { useToast } from '@/hooks/use-toast';
import { doc, setDoc, writeBatch, collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ScrollArea } from './ui/scroll-area';

const formSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  // Password is not handled in the form, only in server action for creation
  role: z.enum(["admin", "manager", "member"]),
  groupIds: z.array(z.string()).min(1, "Phải chọn ít nhất một nhóm."),
  managedGroupIds: z.array(z.string()).optional(),
}).refine(data => {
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
    user: User | null;
    allGroups: Group[];
    loggedInUserRole: Role;
    onUserUpdate: () => void;
}

export function UserForm({ isOpen, onOpenChange, user, allGroups, loggedInUserRole, onUserUpdate }: UserFormProps) {
    const { toast } = useToast();
    const form = useForm<UserFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: '',
            email: '',
            role: 'member',
            groupIds: [],
            managedGroupIds: [],
        },
    });

    useEffect(() => {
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
            });
        }
    }, [user, form, isOpen]);

    const handleFormSubmit = async (data: UserFormValues) => {
        if (!user) {
            toast({ title: "Chức năng bị vô hiệu hóa", description: "Việc tạo người dùng mới phải được thực hiện thông qua server action để đảm bảo an toàn. Chức năng này bị vô hiệu hóa trong bản demo client-side.", variant: "destructive" });
            return;
        }

        try {
            const batch = writeBatch(db);
            const userRef = doc(db, "users", user.id);

            // 1. Update user document in Firestore
            batch.update(userRef, {
                name: data.name,
                role: data.role,
                groupIds: data.groupIds,
                managedGroupIds: data.role === 'manager' ? data.managedGroupIds : [],
            });

            // 2. Update group memberships
            const originalGroupIds = new Set(user.groupIds || []);
            const newGroupIds = new Set(data.groupIds || []);

            // Add user to new groups
            newGroupIds.forEach(gid => {
                if (!originalGroupIds.has(gid)) {
                    const group = allGroups.find(g => g.id === gid);
                    if (group) {
                        const groupRef = doc(db, "groups", gid);
                        batch.update(groupRef, { userIds: [...group.userIds, user.id] });
                    }
                }
            });

            // Remove user from old groups
            originalGroupIds.forEach(gid => {
                if (!newGroupIds.has(gid)) {
                    const group = allGroups.find(g => g.id === gid);
                    if (group) {
                        const groupRef = doc(db, "groups", gid);
                        batch.update(groupRef, { userIds: group.userIds.filter(uid => uid !== user.id) });
                    }
                }
            });

            await batch.commit();
            toast({ title: "Thành công", description: "Thông tin người dùng đã được cập nhật." });
            onUserUpdate(); // Refresh the user list
            onOpenChange(false);

        } catch (error) {
            console.error("Error updating user:", error);
            toast({ title: "Lỗi", description: "Không thể lưu thay đổi.", variant: "destructive" });
        }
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
                                    <FormItem><FormLabel>Email</FormLabel><FormControl><Input placeholder="e.g., john@example.com" {...field} disabled={!!user} /></FormControl><FormMessage /></FormItem>
                                )}/>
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
                                        <div className="space-y-2 rounded-md border p-4">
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
                                            <div className="space-y-2 rounded-md border p-4">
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
