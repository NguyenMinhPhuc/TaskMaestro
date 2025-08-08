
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
import { doc, setDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
// Note: We don't have a server action to create auth users for security reasons in this demo.
// import { createAuthUser } from '@/app/actions';

const formSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  password: z.string().optional(),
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
}

export function UserForm({ isOpen, onOpenChange, onSubmit, user, allGroups, loggedInUserRole }: UserFormProps) {
    const { toast } = useToast();
    const form = useForm<UserFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            name: '',
            email: '',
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
                email: user.email,
                password: '',
                role: user.role,
                groupIds: user.groupIds || [],
                managedGroupIds: user.managedGroupIds || [],
            });
        } else {
            form.reset({
                name: '',
                email: '',
                password: '',
                role: 'member',
                groupIds: [],
                managedGroupIds: [],
            });
        }
    }, [user, form, isOpen]);

    const handleFormSubmit = async (data: UserFormValues) => {
        try {
            const batch = writeBatch(db);

            if (user) { // Editing existing user
                const userRef = doc(db, "users", user.id);
                // In a real app, you would have a server action to update Auth properties (like email)
                // We only update Firestore here.
                batch.update(userRef, {
                    name: data.name,
                    role: data.role,
                    groupIds: data.groupIds,
                    managedGroupIds: data.role === 'manager' ? data.managedGroupIds : [],
                });

                // Update group memberships
                const oldGroupIds = new Set(user.groupIds);
                const newGroupIds = new Set(data.groupIds);
                
                // Add to new groups
                newGroupIds.forEach(gid => {
                    if (!oldGroupIds.has(gid)) {
                        const groupRef = doc(db, "groups", gid);
                        const group = allGroups.find(g => g.id === gid);
                        if(group) batch.update(groupRef, { userIds: [...group.userIds, user.id] });
                    }
                });
                
                // Remove from old groups
                oldGroupIds.forEach(gid => {
                    if (!newGroupIds.has(gid)) {
                        const groupRef = doc(db, "groups", gid);
                        const group = allGroups.find(g => g.id === gid);
                        if (group) batch.update(groupRef, { userIds: group.userIds.filter(uid => uid !== user.id) });
                    }
                });

                await batch.commit();
                toast({ title: "Thành công", description: "Thông tin người dùng đã được cập nhật." });

            } else { // Adding new user - This is complex and requires creating a user in Firebase Auth.
                     // We will block this on the client for this demo. A real app needs a secure server action.
                toast({ title: "Chức năng bị vô hiệu hóa", description: "Việc tạo người dùng mới phải được thực hiện thông qua server action để đảm bảo an toàn. Chức năng này bị vô hiệu hóa trong bản demo.", variant: "destructive" });
                return;
            }

            onOpenChange(false);
        } catch (error) {
            toast({ title: "Lỗi", description: "Không thể lưu thay đổi.", variant: "destructive" });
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
                        <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem><FormLabel>Họ và Tên</FormLabel><FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl><FormMessage /></FormItem>
                        )}/>
                        <FormField control={form.control} name="email" render={({ field }) => (
                            <FormItem><FormLabel>Email</FormLabel><FormControl><Input placeholder="e.g., john@example.com" {...field} disabled={!!user} /></FormControl><FormMessage /></FormItem>
                        )}/>
                        <FormField control={form.control} name="password" render={({ field }) => (
                            <FormItem><FormLabel>Mật khẩu</FormLabel><FormControl><Input type="password" placeholder={"Không thể thay đổi trong giao diện này"} {...field} disabled /></FormControl><FormMessage /></FormItem>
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
