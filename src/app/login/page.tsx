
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
import { LogIn } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useData } from '@/hooks/use-data';
import { Skeleton } from '@/components/ui/skeleton';

const formSchema = z.object({
  email: z.string().email("Email không hợp lệ."),
  password: z.string().min(1, "Mật khẩu không được để trống."),
});

type LoginFormValues = z.infer<typeof formSchema>;


export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { signIn } = useAuth();
  const { loggedInUser, dataLoading } = useData();
  const [isSigningIn, setIsSigningIn] = useState(false);
  
  // This effect will redirect the user away from the login page if they are already logged in.
  // It only runs AFTER the data has finished loading.
  useEffect(() => {
    if (!dataLoading && loggedInUser) {
      router.replace('/');
    }
  }, [loggedInUser, dataLoading, router]);


  const form = useForm<LoginFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsSigningIn(true);
    try {
      await signIn(data.email, data.password);
      toast({
        title: "Đăng nhập thành công!",
        description: `Chào mừng trở lại.`,
      });
      // The useEffect above will handle the redirect once loggedInUser is updated.
    } catch (error: any) {
      toast({
        title: "Đăng nhập thất bại",
        description: error.message || "Đã xảy ra lỗi không mong muốn.",
        variant: "destructive",
      });
    } finally {
        setIsSigningIn(false);
    }
  };

  // While data is loading, or if the user is already logged in and we are about to redirect,
  // show a skeleton to prevent seeing the login form.
  if (dataLoading || loggedInUser) {
       return (
            <main className="min-h-screen bg-background flex items-center justify-center p-4">
                 <div className="w-full max-w-sm space-y-6">
                    <Skeleton className="h-96 w-full" />
                </div>
            </main>
       );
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
                    <Button type="submit" className="w-full" disabled={isSigningIn}>
                        {isSigningIn ? "Đang đăng nhập..." : "Đăng nhập"}
                    </Button>
                    </CardFooter>
                </form>
            </Form>
        </Card>
      </div>
    </main>
  );
}
