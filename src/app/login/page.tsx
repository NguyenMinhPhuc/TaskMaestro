
"use client";

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { LogIn, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useData } from '@/hooks/use-data';

const formSchema = z.object({
  email: z.string().email("Invalid email address."),
  password: z.string().min(1, "Password cannot be empty."),
});

type LoginFormValues = z.infer<typeof formSchema>;

export default function LoginPage() {
  const { toast } = useToast();
  const { signIn } = useAuth();
  const { loggedInUser } = useData();
  const [isSigningIn, setIsSigningIn] = useState(false);
  const router = useRouter();

  useEffect(() => {
    // If the user is already logged in, redirect them to the homepage.
    if (loggedInUser) {
      router.replace('/');
    }
  }, [loggedInUser, router]);
  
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
      // The redirect is now handled by the useEffect hook when loggedInUser state changes.
      toast({
        title: "Login Successful!",
        description: `Welcome back.`,
      });
    } catch (error: any) {
      toast({
        title: "Login Failed",
        description: error.message || "An unexpected error occurred.",
        variant: "destructive",
      });
    } finally {
        setIsSigningIn(false);
    }
  };

  // If the user is logged in, this component will render briefly before redirecting.
  // We can return null or a loading indicator to avoid showing the form flashing.
  if(loggedInUser) {
    return null;
  }

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <Card className="shadow-lg">
            <CardHeader>
            <CardTitle className="text-2xl font-bold text-primary flex items-center gap-2">
                <LogIn /> Login
            </CardTitle>
            <CardDescription>Enter your account details to continue.</CardDescription>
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
                            <FormLabel>Password</FormLabel>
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
                        {isSigningIn ? <Loader2 className="animate-spin" /> : "Login"}
                    </Button>
                    </CardFooter>
                </form>
            </Form>
        </Card>
      </div>
    </main>
  );
}
