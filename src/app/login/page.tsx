
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { LogIn, Users } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { seedInitialData } from '../actions';
import { demoUsers } from '@/lib/data';
import { useAuth } from '@/hooks/use-auth';


const formSchema = z.object({
  email: z.string().email("Email không hợp lệ."),
  password: z.string().min(1, "Mật khẩu không được để trống."),
});

type LoginFormValues = z.infer<typeof formSchema>;

const DemoAccounts = ({ onSelect, onSeed, isSeeding }: { onSelect: (email: string) => void, onSeed: () => void, isSeeding: boolean }) => (
    <Alert>
        <Users className="h-4 w-4" />
        <AlertTitle>Tài khoản Demo</AlertTitle>
        <AlertDescription>
            <p className="mb-2">Mật khẩu cho tất cả tài khoản là: <strong>password</strong></p>
            <ul className="list-disc pl-5 space-y-1">
                {demoUsers.map(user => (
                    <li key={user.username}>
                       <button onClick={() => onSelect(user.email)} className="underline hover:text-primary">
                           {user.email}
                       </button>
                       <span className="text-muted-foreground ml-2 capitalize">({user.role})</span>
                    </li>
                ))}
            </ul>
             <Button onClick={onSeed} size="sm" variant="link" className="mt-2 p-0 h-auto" disabled={isSeeding}>
                {isSeeding ? 'Đang tạo dữ liệu...' : 'Không thấy tài khoản? Nhấn vào đây để tạo dữ liệu mẫu.'}
            </Button>
        </AlertDescription>
    </Alert>
);

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { appUser, signIn, loading } = useAuth();
  const [isSeeding, setIsSeeding] = useState(false);

  useEffect(() => {
    if (appUser) {
      router.push('/');
    }
  }, [appUser, router]);


  const form = useForm<LoginFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const handleSelectUser = (email: string) => {
    form.setValue("email", email);
    form.setValue("password", "password");
  };

  const handleSeedData = async () => {
    setIsSeeding(true);
    try {
      await seedInitialData();
      toast({
        title: "Thành công",
        description: "Dữ liệu mẫu đã được tạo. Vui lòng thử đăng nhập.",
      });
    } catch (error: any) {
        toast({
            title: "Lỗi",
            description: error.message || "Không thể tạo dữ liệu mẫu.",
            variant: "destructive"
        });
    } finally {
        setIsSeeding(false);
    }
  }

  const onSubmit = async (data: LoginFormValues) => {
    try {
      const result = await signIn(data.email, data.password);
      if (result.success) {
        toast({
          title: "Đăng nhập thành công",
          description: `Chào mừng trở lại!`,
        });
        router.push('/');
      } else {
        toast({
          title: "Đăng nhập thất bại",
          description: result.error || "Tên đăng nhập hoặc mật khẩu không đúng.",
          variant: "destructive",
        });
      }
    } catch (error) {
       toast({
        title: "Lỗi đăng nhập",
        description: "Đã xảy ra lỗi không mong muốn.",
        variant: "destructive",
      });
    }
  };
  
  if (loading || appUser) {
    return <div className="min-h-screen flex items-center justify-center"><p>Đang tải...</p></div>;
  }
  
  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <Card className="shadow-lg">
            <CardHeader>
            <CardTitle className="text-2xl font-bold text-primary flex items-center gap-2">
                <LogIn /> Đăng nhập
            </CardTitle>
            <CardDescription>Nhập thông tin tài khoản của bạn để tiếp tục.</CardDescription>
            </CardHeader>
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)}>
                    <CardContent className="space-y-4">
                        <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Email</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g., admin@example.com" {...field} />
                            </FormControl>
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
                            <FormControl>
                                <Input type="password" placeholder="••••••••" {...field} />
                            </FormControl>
                            <FormMessage />
                            </FormItem>
                        )}
                        />
                    </CardContent>
                    <CardFooter>
                    <Button type="submit" className="w-full" disabled={form.formState.isSubmitting || isSeeding}>
                        {form.formState.isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
                    </Button>
                    </CardFooter>
                </form>
            </Form>
        </Card>

        <DemoAccounts onSelect={handleSelectUser} onSeed={handleSeedData} isSeeding={isSeeding} />
      </div>
    </main>
  );
}
