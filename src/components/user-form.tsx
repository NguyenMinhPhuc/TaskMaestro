
"use client";

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import type { User, Project, Role } from '@/lib/types';
import { ScrollArea } from './ui/scroll-area';
import { createUser, editUserInFirestore } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { useData } from '@/hooks/use-data';

const userFormSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  password: z.string().optional(),
  role: z.enum(["admin", "manager", "member"]),
  projectIds: z.array(z.string()).optional(),
  managedProjectIds: z.array(z.string()).optional(),
  avatar: z.string().url().optional(),
}).refine(
    (data) => {
      if (data.role === 'manager' && (!data.managedProjectIds || data.managedProjectIds.length === 0)) {
        return false;
      }
      return true;
    },
    {
      message: "Quản lý phải được giao ít nhất một dự án để quản lý.",
      path: ["managedProjectIds"],
    }
  );

type UserFormValues = z.infer<typeof userFormSchema>;

interface UserFormProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  user: User | null;
  allProjects: Project[];
  loggedInUserRole: Role;
  onUserUpdate: (isNew: boolean, data: Omit<User, 'id'>, id?: string) => void;
}

export function UserForm({
  isOpen,
  onOpenChange,
  user,
  allProjects,
  loggedInUserRole,
}: UserFormProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isNewUser = user === null;

  const formSchemaWithPassword = userFormSchema.refine(
    (data) => {
        if(isNewUser && (!data.password || data.password.length < 6)){
            return false;
        }
        return true;
    },
    {
        message: "Mật khẩu là bắt buộc và phải có ít nhất 6 ký tự.",
        path: ["password"],
    }
  );

  const form = useForm<UserFormValues>({
    resolver: zodResolver(formSchemaWithPassword),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'member',
      projectIds: [],
      managedProjectIds: [],
    },
  });

  useEffect(() => {
    if (isOpen) {
      if (user) {
        form.reset({
          name: user.name,
          email: user.email,
          password: '',
          role: user.role,
          projectIds: user.projectIds || [],
          managedProjectIds: user.managedProjectIds || [],
        });
      } else {
        form.reset({
          name: '',
          email: '',
          password: '',
          role: 'member',
          projectIds: [],
          managedProjectIds: [],
        });
      }
    }
  }, [user, form, isOpen]);

  const handleFormSubmit = async (data: UserFormValues) => {
    setIsSubmitting(true);
    
    const finalUserData: Omit<User, 'id'> & { password?: string } = {
      ...data,
      username: data.email.split('@')[0],
      projectIds: data.projectIds || [],
      managedProjectIds: data.role === 'manager' ? data.managedProjectIds : [],
      avatar: user?.avatar || `https://placehold.co/32x32.png`,
    };

    try {
        if (isNewUser) {
            const result = await createUser(finalUserData);
            if (result.success) {
                toast({ title: "Thành công", description: "Người dùng mới đã được tạo và có thể đăng nhập ngay." });
                onOpenChange(false);
            } else {
                toast({ variant: "destructive", title: "Lỗi", description: result.error });
            }
        } else if(user) {
            const { password, ...updateData } = finalUserData;
            await editUserInFirestore(user.id, updateData);
            toast({ title: 'Thành công', description: 'Thông tin người dùng đã được cập nhật.' });
            onOpenChange(false);
        }
    } catch (error: any) {
        toast({ variant: "destructive", title: "Lỗi", description: error.message });
    } finally {
        setIsSubmitting(false);
    }
  };

  const role = form.watch("role");

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{user ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}</DialogTitle>
           <DialogDescription>
                {isNewUser ? "Tạo tài khoản xác thực và hồ sơ người dùng trong Firestore." : "Chỉnh sửa thông tin người dùng trong Firestore."}
           </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleFormSubmit)} className="space-y-4">
            <ScrollArea className="h-[60vh] p-4">
              <div className="space-y-4">
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Họ và Tên</FormLabel>
                    <FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl><Input type="email" placeholder="e.g., john@example.com" {...field} disabled={!isNewUser} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                
                {isNewUser && (
                  <FormField control={form.control} name="password" render={({ field }) => (
                     <FormItem>
                        <FormLabel>Mật khẩu</FormLabel>
                        <FormControl><Input type="password" placeholder="••••••••" {...field} /></FormControl>
                        <FormMessage />
                    </FormItem>
                  )} />
                )}

                <FormField control={form.control} name="role" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vai trò</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value} disabled={loggedInUserRole !== 'admin'}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Chọn một vai trò" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="member">Thành viên</SelectItem>
                        <SelectItem value="manager">Quản lý</SelectItem>
                        <SelectItem value="admin">Quản trị viên</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />

                {/* Project member checkboxes */}
                <FormField control={form.control} name="projectIds" render={() => (
                  <FormItem>
                    <FormLabel>Là thành viên của Dự án</FormLabel>
                    <div className="space-y-2 rounded-md border p-4 max-h-40 overflow-y-auto">
                      {allProjects.map((project) => (
                        <FormField key={project.id} control={form.control} name="projectIds" render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value?.includes(project.id)}
                                onCheckedChange={(checked) =>
                                  checked
                                    ? field.onChange([...(field.value || []), project.id])
                                    : field.onChange(field.value?.filter((value) => value !== project.id))
                                }
                              />
                            </FormControl>
                            <FormLabel className="font-normal">{project.name}</FormLabel>
                          </FormItem>
                        )} />
                      ))}
                    </div>
                    <FormMessage />
                  </FormItem>
                )} />

                {/* Managed projects (for managers) */}
                {role === 'manager' && (
                  <FormField control={form.control} name="managedProjectIds" render={() => (
                    <FormItem>
                      <FormLabel>Quản lý các Dự án</FormLabel>
                      <div className="space-y-2 rounded-md border p-4 max-h-40 overflow-y-auto">
                        {allProjects.map((project) => (
                          <FormField key={project.id} control={form.control} name="managedProjectIds" render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes(project.id)}
                                  onCheckedChange={(checked) =>
                                    checked
                                      ? field.onChange([...(field.value || []), project.id])
                                      : field.onChange(field.value?.filter((value) => value !== project.id))
                                  }
                                />
                              </FormControl>
                              <FormLabel className="font-normal">{project.name}</FormLabel>
                            </FormItem>
                          )} />
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
              </div>
            </ScrollArea>
            <DialogFooter className="pr-4 pt-4">
              <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isSubmitting}>Hủy</Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="animate-spin" /> : 'Lưu thay đổi'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

    