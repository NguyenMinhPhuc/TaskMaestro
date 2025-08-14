
"use client";

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

const formSchema = z.object({
  currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại."),
  newPassword: z.string().min(6, "Mật khẩu mới phải có ít nhất 6 ký tự."),
  confirmPassword: z.string()
}).refine(data => data.newPassword === data.confirmPassword, {
  message: "Mật khẩu xác nhận không khớp.",
  path: ["confirmPassword"],
});

type ChangePasswordFormValues = z.infer<typeof formSchema>;

interface ChangePasswordFormProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export function ChangePasswordForm({ isOpen, onOpenChange }: ChangePasswordFormProps) {
  const { toast } = useToast();
  const { reauthenticateAndChangePassword } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });
  
  const handleClose = () => {
    form.reset();
    onOpenChange(false);
  }

  const handleFormSubmit = async (data: ChangePasswordFormValues) => {
    setIsSubmitting(true);
    try {
        const result = await reauthenticateAndChangePassword(data.currentPassword, data.newPassword);
        if(result.success) {
            toast({ title: "Thành công", description: "Mật khẩu của bạn đã được thay đổi." });
            handleClose();
        } else {
            toast({ variant: "destructive", title: "Lỗi", description: result.error });
        }
    } catch (error: any) {
      toast({ variant: "destructive", title: "Lỗi không xác định", description: error.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Đổi mật khẩu</DialogTitle>
          <DialogDescription>
            Để bảo mật, vui lòng nhập mật khẩu hiện tại của bạn trước khi đặt mật khẩu mới.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id="change-password-form" onSubmit={form.handleSubmit(handleFormSubmit)}>
              <div className="space-y-4 py-4">
                <FormField
                  control={form.control}
                  name="currentPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mật khẩu hiện tại</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="newPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mật khẩu mới</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <FormField
                  control={form.control}
                  name="confirmPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Xác nhận mật khẩu mới</FormLabel>
                      <FormControl>
                        <Input type="password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
          </form>
        </Form>
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isSubmitting}>Hủy</Button>
          <Button type="submit" form="change-password-form" disabled={isSubmitting}>
            {isSubmitting ? <Loader2 className="animate-spin" /> : 'Lưu thay đổi'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
