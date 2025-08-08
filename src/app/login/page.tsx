
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { User } from '@/lib/types';
import { LogIn } from 'lucide-react';

// This would typically come from an API
const initialUsers: User[] = [
  { id: "user-1", name: "Thành viên 1", avatar: "https://placehold.co/32x32.png" },
  { id: "user-2", name: "Thành viên 2", avatar: "https://placehold.co/32x32.png" },
  { id: "user-3", name: "Thành viên 3", avatar: "https://placehold.co/32x32.png" },
  { id: "user-4", name: "Thành viên 4", avatar: "https://placehold.co/32x32.png" },
  { id: "user-5", name: "Thành viên 5", avatar: "https://placehold.co/32x32.png" },
];

export default function LoginPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    // In a real app, you might fetch this from an API
    // For now, we'll use initialUsers and also check localStorage
    try {
        const storedUsers = localStorage.getItem("users");
        setUsers(storedUsers ? JSON.parse(storedUsers) : initialUsers);
        
        // Ensure users are stored for other pages
        if (!storedUsers) {
            localStorage.setItem("users", JSON.stringify(initialUsers));
        }
    } catch (error) {
        console.error("Failed to access localStorage", error);
        setUsers(initialUsers);
    }
    setIsMounted(true);
  }, []);

  const handleLogin = () => {
    if (selectedUserId) {
      localStorage.setItem('loggedInUserId', selectedUserId);
      router.push('/');
    }
  };

  if (!isMounted) {
    return <div className="min-h-screen flex items-center justify-center"><p>Đang tải...</p></div>;
  }

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-sm shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-primary flex items-center gap-2">
            <LogIn /> Đăng nhập
          </CardTitle>
          <CardDescription>Chọn tài khoản của bạn để tiếp tục.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Select onValueChange={setSelectedUserId} value={selectedUserId}>
              <SelectTrigger>
                <SelectValue placeholder="Chọn thành viên..." />
              </SelectTrigger>
              <SelectContent>
                {users.map((user) => (
                  <SelectItem key={user.id} value={user.id}>
                    <div className="flex items-center gap-2">
                      <img src={user.avatar} alt={user.name} className="w-6 h-6 rounded-full" />
                      <span>{user.name}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleLogin} disabled={!selectedUserId} className="w-full">
            Đăng nhập
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
}
