
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Home, RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function DataViewerPage() {
    const router = useRouter();
    const { appUser: loggedInUser, loading: authLoading } = useAuth();
    const [data, setData] = useState<{ users: any[], groups: any[] } | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!authLoading && (!loggedInUser || loggedInUser.role !== 'admin')) {
            router.push('/');
        }
    }, [loggedInUser, authLoading, router]);

    const fetchData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const usersSnapshot = await getDocs(collection(db, 'users'));
            const users = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            const groupsSnapshot = await getDocs(collection(db, 'groups'));
            const groups = groupsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            setData({ users, groups });
        } catch (e: any) {
            console.error("Error fetching Firestore data:", e);
            setError("Không thể tải dữ liệu từ Firestore. Vui lòng kiểm tra bảng điều khiển Firebase và quy tắc bảo mật của bạn.");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (loggedInUser && loggedInUser.role === 'admin') {
            fetchData();
        }
    }, [loggedInUser]);

    if (authLoading || !loggedInUser) {
        return (
            <div className="min-h-screen bg-background p-8">
                <Skeleton className="h-64 w-full" />
            </div>
        );
    }
    
    return (
        <main className="min-h-screen bg-background p-4 sm:p-6 md:p-8 font-sans">
            <div className="mx-auto max-w-4xl">
                 <div className="flex justify-end gap-2 mb-4">
                    <Button variant="outline" onClick={fetchData} disabled={isLoading}>
                        <RefreshCw className={`mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                        Tải lại dữ liệu
                    </Button>
                    <Link href="/" passHref>
                        <Button variant="outline">
                            <Home className="mr-2" />
                            Trang chủ
                        </Button>
                    </Link>
                </div>
                <Card className="shadow-lg">
                    <CardHeader>
                        <CardTitle className="text-3xl font-bold text-primary">Trình xem dữ liệu Firestore</CardTitle>
                        <CardDescription>Đây là dữ liệu thô từ collections 'users' và 'groups' của bạn.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {isLoading ? (
                            <Skeleton className="h-96 w-full" />
                        ) : error ? (
                             <div className="text-destructive font-medium p-4 border border-destructive/50 bg-destructive/10 rounded-md">
                                <p className="font-bold">Lỗi</p>
                                <p>{error}</p>
                            </div>
                        ) : (
                           <>
                                <div>
                                    <h3 className="text-xl font-semibold mb-2">Người dùng ({data?.users.length || 0})</h3>
                                    <pre className="p-4 rounded-md bg-muted text-muted-foreground text-sm overflow-x-auto h-96">
                                        {JSON.stringify(data?.users, null, 2)}
                                    </pre>
                                </div>
                                 <div>
                                    <h3 className="text-xl font-semibold mb-2">Nhóm ({data?.groups.length || 0})</h3>
                                    <pre className="p-4 rounded-md bg-muted text-muted-foreground text-sm overflow-x-auto h-96">
                                        {JSON.stringify(data?.groups, null, 2)}
                                    </pre>
                                </div>
                           </>
                        )}
                    </CardContent>
                </Card>
            </div>
        </main>
    );
}

