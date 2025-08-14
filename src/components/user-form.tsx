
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
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { useData } from '@/hooks/use-data';
import { updateUserPassword } from '@/app/actions';

const baseSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  role: z.enum(["admin", "manager", "member"]),
  projectIds: z.array(z.string()).optional(),
  managedProjectIds: z.array(z.string()).optional(),
  password: z.string().optional(),
});

const refinement = (data: z.infer<typeof baseSchema>) => {
    if (data.role === 'manager' && (!data.managedProjectIds || data.managedProjectIds.length === 0)) {
        return false;
    }
    return true;
};

const refinementArgs = {
    message: "Quản lý phải được giao ít nhất một dự án để quản lý.",
    path: ["managedProjectIds"],
};

const createFormSchema = baseSchema.extend({
    password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự."),
}).refine(refinement, refinementArgs);

const editFormSchema = baseSchema.extend({
    password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự.").optional().or(z.literal('')),
}).refine(refinement, refinementArgs);


type UserFormValues = z.infer<typeof createFormSchema>;

interface UserFormProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  user: User | null;
  allProjects: Project[];
  loggedInUserRole: Role;
  onUserUpdate: (isNew: boolean, data: Partial<User>, id?: string) => void;
}

export function UserForm({
  isOpen,
  onOpenChange,
  user,
  allProjects,
  loggedInUserRole,
  onUserUpdate,
}: UserFormProps) {
  const { toast } = useToast();
  const { addUser, editUser } = useData();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isNewUser = user === null;
  
  const form = useForm<UserFormValues>({
    resolver: zodResolver(isNewUser ? createFormSchema : editFormSchema),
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
    
    try {
      if (isNewUser) {
        const result = await addUser({
            ...data,
            username: data.email.split('@')[0],
            avatar: `https://placehold.co/32x32.png`,
        });
        if (result.success) {
            toast({ title: "Thành công", description: "Người dùng mới đã được tạo." });
            onOpenChange(false);
        } else {
            toast({ variant: "destructive", title: "Lỗi", description: result.error });
        }
      } else if(user) {
        const { password, ...updateData } = data;
        const finalUpdateData: Partial<User> = {
            ...updateData,
            managedProjectIds: data.role === 'manager' ? data.managedProjectIds : [],
        };

        if (password && password.length >= 6) {
           await updateUserPassword(user.id, password);
        }
        
        await editUser(user.id, finalUpdateData);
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
      <DialogContent className="sm:max-w-md grid-rows-[auto_minmax(0,1fr)_auto] p-0 max-h-[90vh]">
        <DialogHeader className="p-6">
          <DialogTitle>{user ? 'Chỉnh sửa người dùng' : 'Thêm người dùng mới'}</DialogTitle>
           <DialogDescription>
                {user ? "Chỉnh sửa thông tin và quyền truy cập của người dùng." : "Tạo hồ sơ người dùng và tài khoản đăng nhập."}
           </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="user-form" onSubmit={form.handleSubmit(handleFormSubmit)} className="overflow-hidden">
            <ScrollArea className="h-full px-6">
              <div className="space-y-4 pb-4">
                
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

                <FormField control={form.control} name="password" render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {isNewUser ? 'Mật khẩu' : 'Mật khẩu mới (để trống nếu không đổi)'}
                    </FormLabel>
                    <FormControl><Input type="password" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                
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
                    <ScrollArea className="rounded-md border p-4 max-h-52">
                      {allProjects.map((project) => (
                        <FormField key={project.id} control={form.control} name="projectIds" render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0 mb-2 last:mb-0">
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
                    </ScrollArea>
                    <FormMessage />
                  </FormItem>
                )} />

                {/* Managed projects (for managers) */}
                {role === 'manager' && (
                  <FormField control={form.control} name="managedProjectIds" render={() => (
                    <FormItem>
                      <FormLabel>Quản lý các Dự án</FormLabel>
                      <ScrollArea className="rounded-md border p-4 max-h-52">
                        {allProjects.map((project) => (
                          <FormField key={project.id} control={form.control} name="managedProjectIds" render={({ field }) => (
                            <FormItem className="flex flex-row items-start space-x-3 space-y-0 mb-2 last:mb-0">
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
                      </ScrollArea>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
              </div>
            </ScrollArea>
          </form>
        </Form>
        <DialogFooter className="p-6 pt-4 border-t">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={isSubmitting}>Hủy</Button>
          <Button type="submit" form="user-form" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="animate-spin" /> : 'Lưu'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
