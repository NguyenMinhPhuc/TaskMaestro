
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
import type { User } from '@/lib/types';
import { LogIn, Users } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { initialUsers, initialGroups } from '@/lib/data';

const formSchema = z.object({
  username: z.string().min(1, "Tên đăng nhập không được để trống."),
  password: z.string().min(1, "Mật khẩu không được để trống."),
});

type LoginFormValues = z.infer<typeof formSchema>;

const DemoAccounts = ({ users, onSelect }: { users: User[], onSelect: (username: string) => void }) => (
    <Alert>
        <Users className="h-4 w-4" />
        <AlertTitle>Tài khoản Demo</AlertTitle>
        <AlertDescription>
            <p className="mb-2">Mật khẩu cho tất cả tài khoản là: <strong>password</strong></p>
            <ul className="list-disc pl-5 space-y-1">
                {users.map(user => (
                    <li key={user.id}>
                       <button onClick={() => onSelect(user.username)} className="underline hover:text-primary">
                           {user.username}
                       </button>
                       <span className="text-muted-foreground ml-2 capitalize">({user.role})</span>
                    </li>
                ))}
            </ul>
        </AlertDescription>
    </Alert>
);


export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // In a real app, you would fetch users from an API.
    // Here we use localStorage to persist user data for the demo.
    if (typeof window !== 'undefined') {
        if (!localStorage.getItem("users")) {
            localStorage.setItem("users", JSON.stringify(initialUsers));
            localStorage.setItem("groups", JSON.stringify(initialGroups));
        }

        const storedUsers = localStorage.getItem("users");
        if (storedUsers) {
            setUsers(JSON.parse(storedUsers));
        }
    }
    setIsMounted(true);
  }, []);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const handleSelectUser = (username: string) => {
    form.setValue("username", username);
    form.setValue("password", "password");
  };

  const onSubmit = (data: LoginFormValues) => {
    // Read the latest users from localStorage directly on submit
    const storedUsers = localStorage.getItem("users");
    const allUsers = storedUsers ? JSON.parse(storedUsers) : [];
    const user = allUsers.find((u: User) => u.username === data.username && u.password === data.password);
    
    if (user) {
      localStorage.setItem('loggedInUserId', user.id);
      toast({
        title: "Đăng nhập thành công",
        description: `Chào mừng trở lại, ${user.name}!`,
      });
      router.push('/');
    } else {
      toast({
        title: "Đăng nhập thất bại",
        description: "Tên đăng nhập hoặc mật khẩu không đúng.",
        variant: "destructive",
      });
    }
  };
  
  if (!isMounted) {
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
                        name="username"
                        render={({ field }) => (
                            <FormItem>
                            <FormLabel>Tên đăng nhập</FormLabel>
                            <FormControl>
                                <Input placeholder="e.g., admin" {...field} />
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
                    <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                        {form.formState.isSubmitting ? "Đang đăng nhập..." : "Đăng nhập"}
                    </Button>
                    </CardFooter>
                </form>
            </Form>
        </Card>

        {users.length > 0 && <DemoAccounts users={users} onSelect={handleSelectUser} />}

      </div>
    </main>
  );
}
