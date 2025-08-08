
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
import { useAuth } from '@/hooks/use-auth';
import { useData } from '@/hooks/use-data';
import { Skeleton } from '@/components/ui/skeleton';

const formSchema = z.object({
  email: z.string().email("Email không hợp lệ."),
  password: z.string().min(1, "Mật khẩu không được để trống."),
});

type LoginFormValues = z.infer<typeof formSchema>;

const DemoAccounts = ({ onSelect, onSeed, isSeeding }: { onSelect: (email: string) => void, onSeed: () => void, isSeeding: boolean }) => {
    const { demoUsers, dataLoading } = useData();
    
    // This derived state will be false until data is loaded and demo users are confirmed to exist.
    const hasDemoUsers = !dataLoading && demoUsers.some(u => u.email.endsWith('@example.com'));

    if (dataLoading) {
        return (
            <Alert>
                <Users className="h-4 w-4" />
                <AlertTitle>Đang tải tài khoản Demo...</AlertTitle>
                <AlertDescription>
                     <div className="space-y-2 mt-2">
                        <Skeleton className="h-4 w-4/5" />
                        <Skeleton className="h-4 w-full" />
                    </div>
                </AlertDescription>
            </Alert>
        );
    }

    return (
        <Alert>
            <Users className="h-4 w-4" />
            <AlertTitle>Tài khoản Demo</AlertTitle>
            <AlertDescription>
                {hasDemoUsers ? (
                     <>
                        <p className="mb-2">Mật khẩu cho tất cả tài khoản là: <strong>password</strong></p>
                        <ul className="list-disc pl-5 space-y-1">
                            {demoUsers.filter(u => u.email.endsWith('@example.com')).map(user => (
                                <li key={user.username}>
                                <button onClick={() => onSelect(user.email)} className="underline hover:text-primary">
                                    {user.email}
                                </button>
                                <span className="text-muted-foreground ml-2 capitalize">({user.role})</span>
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <p className="text-sm text-muted-foreground">Không tìm thấy dữ liệu mẫu.</p>
                )}
                <Button onClick={onSeed} size="sm" variant="link" className="mt-2 p-0 h-auto" disabled={isSeeding}>
                    {isSeeding ? 'Đang tạo dữ liệu...' : 'Không thấy tài khoản? Nhấn vào đây để tạo dữ liệu mẫu.'}
                </Button>
            </AlertDescription>
        </Alert>
    );
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { authLoading, signIn } = useAuth();
  const { loggedInUser, seedData, isSeeding, dataLoading } = useData();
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

  const handleSelectUser = (email: string) => {
    form.setValue("email", email);
    form.setValue("password", "password");
  };

  const handleSeedData = async () => {
    try {
      await seedData();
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
    }
  }

  const onSubmit = async (data: LoginFormValues) => {
    setIsSigningIn(true);
    try {
      await signIn(data.email, data.password);
      toast({
        title: "Đăng nhập thành công!",
        description: `Chào mừng trở lại.`,
      });
      // The useEffect will handle the redirect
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
                    <Button type="submit" className="w-full" disabled={isSigningIn || isSeeding}>
                        {isSigningIn ? "Đang đăng nhập..." : "Đăng nhập"}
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
