
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useData } from '@/hooks/use-data';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Home, RefreshCw } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function DataViewerPage() {
    const router = useRouter();
    const { authLoading } = useAuth();
    const { loggedInUser, users, projects, tasks, loading: dataLoading, refreshData } = useData();
    const [isLoading, setIsLoading] = useState(true);
    
    useEffect(() => {
        setIsLoading(authLoading || dataLoading);
    }, [authLoading, dataLoading]);

    useEffect(() => {
        if (!isLoading && (!loggedInUser || loggedInUser.role !== 'admin')) {
            router.push('/');
        }
    }, [loggedInUser, isLoading, router]);

    if (isLoading || !loggedInUser) {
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
                    <Button variant="outline" onClick={refreshData} disabled={isLoading}>
                        <RefreshCw className={`mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                        Dữ liệu được cập nhật theo thời gian thực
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
                        <CardDescription>Đây là dữ liệu thô từ các collection trong Firestore của bạn.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {isLoading ? (
                            <Skeleton className="h-96 w-full" />
                        ) : (
                           <>
                                <div>
                                    <h3 className="text-xl font-semibold mb-2">Người dùng ({users.length || 0})</h3>
                                    <pre className="p-4 rounded-md bg-muted text-muted-foreground text-sm overflow-x-auto h-96">
                                        {JSON.stringify(users, null, 2)}
                                    </pre>
                                </div>
                                 <div>
                                    <h3 className="text-xl font-semibold mb-2">Dự án ({projects.length || 0})</h3>
                                    <pre className="p-4 rounded-md bg-muted text-muted-foreground text-sm overflow-x-auto h-96">
                                        {JSON.stringify(projects, null, 2)}
                                    </pre>
                                </div>
                                <div>
                                    <h3 className="text-xl font-semibold mb-2">Công việc ({tasks.length || 0})</h3>
                                    <pre className="p-4 rounded-md bg-muted text-muted-foreground text-sm overflow-x-auto h-96">
                                        {JSON.stringify(tasks, null, 2)}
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
