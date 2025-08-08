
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
import type { User, Project, Role } from '@/lib/types';
import { ScrollArea } from './ui/scroll-area';

// Schemas
const newUserSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  // Password is only for creation, not for storing in Firestore
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự."),
  role: z.enum(["admin", "manager", "member"]),
  projectIds: z.array(z.string()).min(1, "Phải chọn ít nhất một dự án."),
  managedProjectIds: z.array(z.string()).optional(),
  avatar: z.string().url().optional(),
});

const existingUserSchema = z.object({
  name: z.string().min(1, "Tên không được để trống."),
  email: z.string().email("Email không hợp lệ."),
  role: z.enum(["admin", "manager", "member"]),
  projectIds: z.array(z.string()).min(1, "Phải chọn ít nhất một dự án."),
  managedProjectIds: z.array(z.string()).optional(),
  avatar: z.string().url().optional(),
});

const formSchema = (isNew: boolean) =>
  (isNew ? newUserSchema : existingUserSchema).refine(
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

type UserFormValuesNew = z.infer<typeof newUserSchema>;
type UserFormValuesExisting = z.infer<typeof existingUserSchema>;
type UserFormValues = UserFormValuesNew | UserFormValuesExisting;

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
  onUserUpdate,
}: UserFormProps) {
  const isNewUser = user === null;

  const schema = formSchema(isNewUser);

  const form = useForm<UserFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      role: 'member',
      projectIds: [],
      managedProjectIds: [],
      ...(isNewUser ? { password: '' } : {}),
    } as any,
  });

  useEffect(() => {
    if (isOpen) {
      if (user) {
        form.reset({
          name: user.name,
          email: user.email,
          role: user.role,
          projectIds: user.projectIds || [],
          managedProjectIds: user.managedProjectIds || [],
        } as any);
      } else {
        form.reset({
          name: '',
          email: '',
          role: 'member',
          projectIds: [],
          managedProjectIds: [],
          password: '',
        } as any);
      }
    }
  }, [user, form, isOpen]);

  const handleFormSubmit = (data: UserFormValues) => {
    // The password is handled by Firebase Auth, not stored in the document.
    // We only pass it for creation, but it won't be in the final User object for Firestore.
    const { password, ...userDataForFirestore } = data as any;

    const finalUserData: Omit<User, 'id'> = {
      ...userDataForFirestore,
      username: data.email.split('@')[0],
      managedProjectIds: data.role === 'manager' ? data.managedProjectIds : [],
      avatar: user?.avatar || `https://placehold.co/32x32.png`,
    };

    onUserUpdate(isNewUser, finalUserData, user?.id);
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
                      <FormControl><Input type="password" {...field} /></FormControl>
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
