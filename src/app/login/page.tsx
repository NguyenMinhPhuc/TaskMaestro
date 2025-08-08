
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
  const { authLoading, signIn } = useAuth();
  const { loggedInUser, dataLoading } = useData();
  const [isSigningIn, setIsSigningIn] = useState(false);
  
  useEffect(() => {
    // Redirect if user is already logged in and all data is loaded
    if (!authLoading && !dataLoading && loggedInUser) {
      router.replace('/');
    }
  }, [loggedInUser, authLoading, dataLoading, router]);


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
      router.replace('/');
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
  
  // Show loading skeleton if either auth or initial data is loading,
  // or if we have a logged-in user but are still waiting for data to load before redirecting.
  if (authLoading || (loggedInUser && dataLoading)) {
    return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
             <div className="flex flex-col items-center gap-4">
                <svg className="animate-spin h-8 w-8 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <p className="text-muted-foreground">Đang xác thực...</p>
            </div>
        </div>
    );
  }

  // If we've finished loading but have a logged in user, don't render the form.
  // The useEffect will redirect shortly. This prevents a flash of the login form.
  if (!authLoading && !dataLoading && loggedInUser) {
    return null; 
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
